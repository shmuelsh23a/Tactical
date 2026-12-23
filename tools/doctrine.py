#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Search the doctrine corpus in docs/Doctrine.

The corpus is a published retrieval index: 426 US Army doctrine documents
(77,597 pages) parsed to ~223,000 chunks, each carrying its designator, its
heading path and -- the part that matters for citing -- the **doctrine
paragraph numbers** it spans (para_ref_start / para_ref_end). A finding from
here is quotable as "ATP 3-21.8 (2024), para 1-9", which is how
docs/sources.md wants a figure recorded.

    # what manuals are in there
    py tools/doctrine.py --list
    py tools/doctrine.py --list 3-21

    # find a phrase, newest manuals first
    py tools/doctrine.py --find "base of fire"
    py tools/doctrine.py --find "support by fire" --doc 3-21.8 -n 5
    py tools/doctrine.py --find "actions on contact" --doc 3-21.8 --full

    # a regex, and a heading filter
    py tools/doctrine.py --find "squad.{0,20}wedge" --regex
    py tools/doctrine.py --find "breach" --heading "URBAN"

    # tables only (TOE, ranges, planning figures)
    py tools/doctrine.py --find "rate of fire" --tables

    # one chunk in full, by id
    py tools/doctrine.py --show "doctrine_current:row0219#00058"

A full scan of the corpus takes about a second, so there is no index to
build and no cache to go stale. On Windows set PYTHONUTF8=1, or the console
mangles the manuals' quotes and dashes.

Two ways to search, and they answer different questions:

- **Text search** (the default) is literal or regex. Use it when you know
  doctrine's own term -- "base of fire", "bounding overwatch" -- because
  doctrine repeats its defined terms verbatim and an exact hit is proof.
  It will miss a paraphrase: "covering fire" finds nothing.
- **`--semantic`** ranks by meaning, using the corpus's stored
  voyage-context-4 vectors. Use it when you have our words and not
  doctrine's, or a question rather than a term:

      py tools/doctrine.py --semantic --find "when does a squad stop firing and move"

  It needs a VOYAGE_API_KEY (in `.env` at the repo root; `.env.example`
  shows the name) to embed the query with the same model that embedded the
  chunks. The first run builds a cached vector matrix beside the index,
  about 15 seconds; after that a query is roughly a second plus the API
  call. Scores are cosine, printed before the citation.

  **It ranks loosely, and that is structural.** The index's vectors are
  *contextualized*: each chunk was embedded in a group with its neighbours,
  so re-embedding a chunk's own embed_text alone scores about 0.73 against
  its stored vector, not 1.0. Query vectors sit in a different part of the
  space again, so scores compress into roughly 0.3-0.55 and the order is
  only approximate -- a near-verbatim query put its own target third, under
  two chunks that were merely adjacent in subject. So use --semantic to
  find out what doctrine *calls* a thing, then prove it with a text search
  and quote that. Do not embed queries as documents to "fix" the scores:
  measured, that is worse (0.67).

**Without the index** (590 MB and gitignored, so a cloud session does not
have it, and Google Drive's connector fetches no file over 10 MB) the tool
searches text held locally, by text search only:

    # once, where the index is: the text without the vectors, in small pieces
    py tools/doctrine.py --export-text some/folder

    # in the cloud session, on the pieces it fetched
    python3 tools/doctrine.py --import /path/to/pieces

    # or single manuals, from their parsed windows in the author's corpus
    # pipeline (parsed/doctrine_current_rowNNNN/w*.json)
    python3 tools/doctrine.py --import /path/to/windows

With all the pieces it is the same chunks as the index. With less it says
what it searched, and no hit then means "not in what is held", never
"not in doctrine". Single manuals are split one row per doctrine paragraph.

**Chunk counts are not a measurement.** The manifest says so outright: this
is a retrieval index, not a unit set. "81 chunks mention X" is an artefact
of an 1,800-character chunker, not a fact about doctrine. Quote paragraphs,
never counts.
"""
import argparse
import csv
import io
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
CORPUS = os.path.join(REPO, "docs", "Doctrine", "US", "doctrine_current")

META = [
    "chunk_id", "doc_id", "seq", "designator", "title", "year", "heading_path",
    "printed_page_start", "printed_page_end", "para_ref_start", "para_ref_end",
    "page_start", "has_table",
]


def newest_release(root=CORPUS):
    """The latest dated release directory under the corpus root."""
    if not os.path.isdir(root):
        sys.exit("no corpus at " + root)
    stamps = sorted(d for d in os.listdir(root) if os.path.isdir(os.path.join(root, d)))
    if not stamps:
        sys.exit("no dated release under " + root)
    return os.path.join(root, stamps[-1])


def documents(release):
    with io.open(os.path.join(release, "documents.csv"), encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def cite(r):
    """A doctrine citation: designator (year), paragraphs, printed page."""
    bits = ["%s (%s)" % (r["designator"], r["year"])]
    a = (r.get("para_ref_start") or "").strip()
    b = (r.get("para_ref_end") or "").strip()
    if a:
        bits.append("para " + a if (not b or a == b) else "paras %s–%s" % (a, b))
    p = (r.get("printed_page_start") or "").strip()
    if p:
        bits.append("p. " + p)
    elif r.get("page_start"):
        bits.append("pdf p. %s" % r["page_start"])
    if r.get("has_table"):
        bits.append("[table]")
    return " · ".join(bits)


# ---------------------------------------------- text held without the index

def has_index(release):
    return os.path.exists(os.path.join(release, "chunks.parquet"))


def manifest(release):
    with io.open(os.path.join(release, "manifest.json"), encoding="utf-8") as fh:
        return json.load(fh)


def row_dir(release, doc_id):
    """Where one manual's parsed windows are kept when there is no index. Gitignored."""
    return os.path.join(release, "parsed", doc_id.replace(":", "_"))


def text_dir(release):
    """Where the whole corpus's text is kept when there is no index. Gitignored."""
    return os.path.join(release, "text")


def files_in(d):
    """The files held in a folder; one still being written starts with a dot."""
    return [os.path.join(d, n) for n in sorted(os.listdir(d)) if n[0] != "."] if os.path.isdir(d) else []


def name_of(r):
    """What a held manual is cited and asked for by: a few have no designator."""
    return r["designator"] or r["title"]


def pages_held(release, r):
    """
    A manual's pages that were really read, {pdf page: page}. What is held and
    what is searched both come from here: a page the parser failed on is
    missing, whatever its window's range says.
    """
    out = {}
    for p in files_in(row_dir(release, r["doc_id"])):
        with io.open(p, encoding="utf-8") as fh:
            w = json.load(fh)
        for page in w["raw"]["markdown"]["pages"]:
            if page.get("success") is not False and isinstance(page.get("markdown"), str):
                out[w["start"] + page["page_number"]] = page
    return out


#: A numbered doctrine paragraph's opening: "2-134. ", "**A-1.** ", "*5-73.* ".
PARA = re.compile(r"^[\s>*_#]{0,6}((?:[A-Z]{1,2}|\d{1,2})-\d{1,3})\.(?=[\s*_]|$)")
HEADING = re.compile(r"^(#{1,6})\s+(.*)$")
PAGE_NO = re.compile(r"^(?:\d{1,3}|(?:[A-Z]{1,2}|\d{1,2})-\d{1,3}|[ivxl]+)$")


def margin_lines(part, designator):
    """A header's or footer's lines without the designator, date and markup: [(what is left, the line)]."""
    out = []
    for line in (part or "").splitlines():
        t = re.sub(r"[*#_|]", " ", line)
        if designator:
            t = t.replace(designator, " ")
        t = " ".join(re.sub(r"\b\d{1,2} [A-Z][a-z]+ \d{4}\b", " ", t).split())
        if t:
            out.append((t, line))
    return out


def running_titles(pages, designator):
    """The header and footer lines that stand on more than one page, whatever number is with them."""
    seen = {}
    for at, page in pages.items():
        for part in ("header", "footer"):
            for t, _ in margin_lines(page.get(part), designator):
                seen.setdefault(re.sub(r"\d+", "#", t).lower(), set()).add(at)
    return set(t for t, ats in seen.items() if len(ats) > 1)


def margin(part, designator, titles):
    """
    One header or footer, as (the page number printed there or "", the
    manual's own text there). The parser sometimes puts a whole paragraph in
    the footer, above the line with the designator, date and page number.
    """
    printed, body = "", []
    for t, line in margin_lines(part, designator):
        if PAGE_NO.match(t):
            printed = printed or t
        elif re.sub(r"\d+", "#", t).lower() not in titles:
            body.append(line)
    return printed, body


def is_a_paragraph(lines):
    """Whether text from a margin is body text the page's own text may go on from, not a title used once."""
    return any(PARA.match(line) for line in lines) or len(" ".join(lines)) > 60


def paragraphs(release, r):
    """
    One held manual as rows shaped like the index's chunks, one per doctrine
    paragraph. Text that follows no number of its own -- under a new heading,
    after a page that is missing -- is cited by its page alone, a row a page:
    a wrong number is worse than none. A heading is also the first line of its
    row, so it is searched: the parse makes headings of body text now and then.
    """
    path, out, cur, on_page = [], [], None, {}
    pages = pages_held(release, r)
    titles = running_titles(pages, r["designator"])

    def flush(cur):
        text = "\n".join(cur["lines"]).strip() if cur else ""
        if text:
            on_page[cur["page_start"]] = nth = on_page.get(cur["page_start"], 0) + 1
            row = dict(cur, text=text, seq=len(out), has_table="<table" in text or "\n|" in "\n" + text,
                       chunk_id="%s#pdf%04d.%d" % (r["doc_id"], cur["page_start"], nth))
            del row["lines"]
            out.append(row)

    def begin(para, at, printed, headed=True):
        return {
            "doc_id": r["doc_id"], "designator": name_of(r), "title": r["title"], "year": r["year"],
            "heading_path": " > ".join(h for _, h in path) if headed else "", "para_ref_start": para, "para_ref_end": para,
            "page_start": at, "page_end": at, "printed_page_start": printed, "printed_page_end": printed, "lines": [],
        }

    def margin_rows(lines, at, printed):
        """
        Text from a margin, in rows of its own. Where on the page it stood is
        not recorded, so neither is the heading it was under.
        """
        cur = None
        for line in lines:
            para = PARA.match(line)
            if para or cur is None:
                flush(cur)
                cur = begin(para.group(1) if para else "", at, printed, headed=False)
            cur["lines"].append(line)
        flush(cur)

    last = None
    for at, page in sorted(pages.items()):
        foot_no, foot = margin(page.get("footer"), r["designator"], titles)
        head_no, top = margin(page.get("header"), r["designator"], titles)
        printed = foot_no or head_no
        # The page's text may go on from a paragraph in the margin, and not from this one.
        if cur and (at != last + 1 or not cur["para_ref_start"] or is_a_paragraph(top)):
            flush(cur)
            cur = None
        last = at
        margin_rows(top, at, printed)
        for line in page["markdown"].splitlines():
            para, head = PARA.match(line), HEADING.match(line)
            if head and not para:
                depth = len(head.group(1))
                path[:] = [(d, h) for d, h in path if d < depth] + [(depth, head.group(2).strip(" *#"))]
            if para or head or cur is None:
                flush(cur)
                cur = begin(para.group(1) if para else "", at, printed)
            cur["lines"].append(line)
            if line.strip():
                cur["page_end"], cur["printed_page_end"] = at, printed
        if is_a_paragraph(foot):
            flush(cur)
            cur = None
        margin_rows(foot, at, printed)
    flush(cur)
    return out


def numbers_missing(rows):
    """Paragraph numbers skipped inside a chapter: text the parse lost, or ran together."""
    seen = {}
    for r in rows:
        if r["para_ref_start"]:
            chapter, n = r["para_ref_start"].rsplit("-", 1)
            seen.setdefault(chapter, set()).add(int(n))
    return ["%s-%d" % (c, n) for c, ns in seen.items() for n in range(1, max(ns)) if n not in ns]


def held(release):
    """The manuals held one by one, each with `_missing`: how many of its pages are not."""
    rows = []
    for r in documents(release):
        have = pages_held(release, r)
        if have:
            rows.append(dict(r, _missing=max(0, int(r["pages"] or 0) - len(have))))
    return rows


#: Uncompressed text in one exported piece, in bytes, and the most a piece may
#: come to: Google Drive's connector hands a cloud session no file over 10 MB.
PIECE_BYTES = 40_000_000
PIECE_LIMIT = 9_500_000


def export_text(release, out, piece_bytes=PIECE_BYTES, limit=PIECE_LIMIT):
    """
    The index's text without its vectors, as a few small .jsonl.xz pieces.

    Each opens with a header saying which piece it is, of which split of which
    index, because a file fetched by a connector loses its name.
    """
    import hashlib
    import lzma

    if not has_index(release):
        sys.exit("--export-text reads chunks.parquet, which is not here: run it where the index is")
    sha = hashlib.sha256()
    with open(os.path.join(release, "chunks.parquet"), "rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            sha.update(block)
    if sha.hexdigest() != manifest(release)["files"]["chunks.parquet"]:
        sys.exit("chunks.parquet is not the file manifest.json records (sha256 differs), so it is not exported as that release")
    print("reading the index; the whole export takes some minutes", flush=True)
    lines = []
    for r in scan(release, lambda t: 1):
        r.pop("_hits")
        lines.append(json.dumps(r, ensure_ascii=False).encode("utf-8"))
    os.makedirs(out, exist_ok=True)
    while True:
        pieces, size = [[]], 0
        for line in lines:
            if size and size + len(line) > piece_bytes:
                pieces.append([])
                size = 0
            pieces[-1].append(line)
            size += len(line)
        written = []
        for i, piece in enumerate(pieces, 1):
            head = {"doctrine_text": i, "of": len(pieces), "split": piece_bytes, "index": sha.hexdigest(),
                    "rows": len(piece), "total": len(lines)}
            p = os.path.join(out, "doctrine_text_%03d_of_%03d.jsonl.xz" % (i, len(pieces)))
            written.append(p)
            with lzma.open(p, "wb") as fh:
                fh.write(b"\n".join([json.dumps(head).encode("utf-8")] + piece) + b"\n")
            if os.path.getsize(p) > limit:
                print("over %.1f MB, so starting again with smaller pieces" % (limit / 1e6), flush=True)
                break
            print("%s  %.1f MB" % (p, os.path.getsize(p) / 1e6), flush=True)
        else:
            break
        # Too big to be fetched: start again with smaller pieces.
        if all(len(piece) == 1 for piece in pieces):
            sys.exit("a single chunk is over the limit of %d bytes" % limit)
        for p in written:
            os.remove(p)
        piece_bytes //= 2
    print("%d chunks in %d piece(s)" % (len(lines), len(written)))


def text_pieces(release):
    """The pieces of the corpus's text held here, [(path, header)] in order."""
    out = []
    for p in files_in(text_dir(release)):
        with io.open(p, encoding="utf-8", newline="\n") as fh:
            out.append((p, json.loads(fh.readline())))
    return out


def whole(pieces):
    """Whether these are every piece of one split, with every row in them."""
    return bool(pieces) and len(pieces) == pieces[0][1]["of"] and sum(h["rows"] for _, h in pieces) == pieces[0][1]["total"]


def import_piece(release, path):
    """Hold one exported piece, unpacked. False when the file is no such thing."""
    import lzma

    try:
        with lzma.open(path, "rt", encoding="utf-8", newline="\n") as fh:
            first, body = fh.readline(), fh.read()
        head = json.loads(first)
        split = (head["of"], head["split"], head["total"])
        name = "%03d.jsonl" % head["doctrine_text"]
    except (lzma.LZMAError, EOFError, ValueError, KeyError, TypeError):
        return False
    if head["index"] != manifest(release)["files"]["chunks.parquet"]:
        sys.exit("%s is of another index than this release's manifest records" % path)
    if body.count("\n") != head["rows"]:
        sys.exit("%s is cut short: %d of %d rows" % (path, body.count("\n"), head["rows"]))
    os.makedirs(text_dir(release), exist_ok=True)
    for old, h in text_pieces(release):
        if (h["of"], h["split"], h["total"]) != split:
            os.remove(old)  # another split of the same text: its pieces do not fit these
    # Under its own name only once it is all there: an import cut off leaves no short piece.
    part = os.path.join(text_dir(release), "." + name)
    with io.open(part, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(first + body)
    os.replace(part, os.path.join(text_dir(release), name))
    return True


def import_held(release, paths):
    """
    Take what a cloud session can download: pieces of the exported corpus
    text, or a single manual's parsed windows (JSON, one per page range).
    What a file is comes from inside it, never from its name.
    """
    known = dict((r["doc_id"], r) for r in documents(release))
    files = []
    for p in paths:
        if not os.path.exists(p):
            sys.exit("no such file or folder: " + p)
        files += sorted(os.path.join(d, n) for d, _, ns in os.walk(p) for n in ns) if os.path.isdir(p) else [p]
    pieces, manuals = 0, {}
    for p in files:
        if import_piece(release, p):
            pieces += 1
            continue
        try:
            with io.open(p, encoding="utf-8") as fh:
                w = json.load(fh)
            r, start = known[w["doc_id"]], int(w["start"])
            w["raw"]["markdown"]["pages"][0]["page_number"]
        except (OSError, ValueError, LookupError, TypeError):
            sys.stderr.write("neither corpus text nor a window of a manual in documents.csv, left out: %s\n" % p)
            continue
        os.makedirs(row_dir(release, r["doc_id"]), exist_ok=True)
        shutil.copyfile(p, os.path.join(row_dir(release, r["doc_id"]), "w%05d.json" % start))
        manuals[r["doc_id"]] = r
    if pieces:
        have = text_pieces(release)
        print("corpus text: %d of %d pieces held%s" % (len(have), have[0][1]["of"], "" if whole(have) else " -- NOT the whole corpus yet"))
    for r in held(release):
        if r["doc_id"] in manuals:
            print("%s: %d of %s pages held" % (name_of(r), int(r["pages"] or 0) - r["_missing"], r["pages"] or "?"))
            lost = numbers_missing(paragraphs(release, r))
            if lost:
                print("  paragraph numbers not found in its text: " + ", ".join(lost))
    if not pieces and not manuals:
        sys.exit("nothing imported")


def asked_for(name, doc):
    return not doc or any(d.lower() in (name or "").lower() for d in doc)


def held_rows(release, doc=None):
    """Every row held here without the index: the corpus's text, and while that is not whole, single manuals."""
    pieces, complete = text_pieces(release), set()
    if not whole(pieces):
        for r in held(release):
            if not r["_missing"]:
                complete.add(r["doc_id"])
            if asked_for(name_of(r), doc):
                for row in paragraphs(release, r):
                    yield row
    for p, head in pieces:
        with io.open(p, encoding="utf-8", newline="\n") as fh:
            fh.readline()
            n = 0
            for line in fh:
                n += 1
                row = json.loads(line)
                if row["doc_id"] not in complete and asked_for(row["designator"], doc):
                    yield row
            if n != head["rows"]:
                sys.exit("%s is damaged, %d of %d rows: import it again" % (p, n, head["rows"]))


def coverage(release, doc=None):
    """
    What a search here leaves out, in a sentence, or None when it leaves out
    nothing. Exits when nothing asked for is held.
    """
    pieces = text_pieces(release)
    if has_index(release) or whole(pieces):
        return None
    rows = [r for r in held(release) if asked_for(name_of(r), doc)]
    if not rows and not pieces:
        sys.exit("No chunks.parquet here, and no text held of %s. Import the corpus text or a manual (--import; see --help)."
                 % (", ".join(doc) if doc else "any manual"))
    said = ["%s (%s)%s" % (name_of(r), r["year"], ", %d pages missing" % r["_missing"] if r["_missing"] else "") for r in rows]
    if pieces:
        said.append("%d of the corpus text's %d pieces" % (len(pieces), pieces[0][1]["of"]))
    text = "NOT the whole corpus. Searched only: " + "; ".join(said) + "."
    absent = [d for d in doc or [] if not any(asked_for(name_of(r), [d]) for r in rows)]
    if absent and not pieces:
        text += " Not held: %s." % ", ".join(absent)
    return text


def scan(release, match, doc=None, heading=None, tables=False, columns=None):
    """Every chunk whose text satisfies `match`, as dicts. One pass, no index."""
    if not has_index(release):
        head_re = re.compile(heading, re.I) if heading else None
        for row in held_rows(release, doc):
            if (tables and not row["has_table"]) or (head_re and not head_re.search(row["heading_path"] or "")):
                continue
            n = match(row["text"] or "")
            if n:
                yield dict(row, _hits=n)
        return

    import pyarrow.parquet as pq

    cols = list(dict.fromkeys((columns or META) + ["text"]))
    want_doc = [d.lower() for d in (doc or [])]
    head_re = re.compile(heading, re.I) if heading else None
    pf = pq.ParquetFile(os.path.join(release, "chunks.parquet"))
    for batch in pf.iter_batches(batch_size=4000, columns=cols):
        d = batch.to_pydict()
        for i in range(len(d["text"])):
            text = d["text"][i] or ""
            if tables and not d["has_table"][i]:
                continue
            if want_doc:
                desig = (d["designator"][i] or "").lower()
                if not any(w in desig for w in want_doc):
                    continue
            if head_re and not head_re.search(d["heading_path"][i] or ""):
                continue
            n = match(text)
            if n:
                row = dict((k, d[k][i]) for k in cols)
                row["_hits"] = n
                yield row


# ---------------------------------------------------------------- semantic

#: The corpus's own model. A query must be embedded by the *same* model that
#: embedded the chunks, or the vectors are not comparable at all.
MODEL = "voyage-context-4"
VOYAGE_URL = "https://api.voyageai.com/v1/contextualizedembeddings"


def load_env(repo=REPO):
    """
    Read `.env` into os.environ without a dependency, and without
    overwriting anything already set in the shell. Values are not logged:
    the file is gitignored and stays unprinted.
    """
    path = os.path.join(repo, ".env")
    if not os.path.exists(path):
        return
    with io.open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip(), v.strip().strip('"').strip("'")
            if k and v and k not in os.environ:
                os.environ[k] = v


def embed_query(text, model=MODEL, dim=1024):
    """
    One query vector from Voyage. `input_type="query"` matters: it is what
    the corpus's manifest records as the query side of the same embedding,
    and it makes Voyage prepend its retrieval prompt.
    """
    import urllib.error
    import urllib.request

    key = os.environ.get("VOYAGE_API_KEY")
    if not key:
        sys.exit(
            "No VOYAGE_API_KEY. Put it in .env at the repo root -- copy "
            ".env.example to .env and fill in the value -- or set it in the "
            "shell. Without it, drop --semantic and search text instead."
        )
    body = json.dumps({
        "inputs": [[text]],
        "model": model,
        "input_type": "query",
        "output_dimension": dim,
        "output_dtype": "float",
    }).encode("utf-8")
    req = urllib.request.Request(
        VOYAGE_URL, data=body,
        headers={"Authorization": "Bearer " + key, "content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            payload = json.load(resp)
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:400]
        sys.exit("Voyage refused the query (HTTP %s): %s" % (e.code, detail))
    except urllib.error.URLError as e:
        sys.exit("Could not reach Voyage: %s" % e.reason)
    # data[i].data[j].embedding -- one input, one chunk in it.
    return payload["data"][0]["data"][0]["embedding"]


def vectors(release, rebuild=False):
    """
    Every chunk vector as one (N, 1024) matrix, L2-normalised, with the
    chunk ids in the same order.

    Pulling them out of the parquet takes about ten seconds, so the matrix
    is cached beside it as .npy and memory-mapped after that. It is kept in
    float16, as the index stores it -- 457 MB rather than the 913 MB
    float32 would cost -- and scored in blocks, so neither the cache nor a
    query has to be held in memory whole. The cache is gitignored, like the
    index it comes from.
    """
    import numpy as np
    import pyarrow.parquet as pq

    mat_p = os.path.join(release, "vectors.f16.npy")
    ids_p = os.path.join(release, "vectors.ids.json")
    if not rebuild and os.path.exists(mat_p) and os.path.exists(ids_p):
        with io.open(ids_p, encoding="utf-8") as fh:
            return np.load(mat_p, mmap_mode="r"), json.load(fh)

    sys.stderr.write("building the vector cache (once, ~15s)\n")
    pf = pq.ParquetFile(os.path.join(release, "chunks.parquet"))
    blocks, ids = [], []
    for batch in pf.iter_batches(batch_size=8000, columns=["chunk_id", "embedding"]):
        col = batch.column("embedding")
        a = col.flatten().to_numpy(zero_copy_only=False).reshape(len(col), -1).astype(np.float32)
        blocks.append(a)
        ids.extend(batch.column("chunk_id").to_pylist())
    mat = np.concatenate(blocks)
    mat /= np.clip(np.linalg.norm(mat, axis=1, keepdims=True), 1e-12, None)
    mat = mat.astype(np.float16)
    np.save(mat_p, mat)
    with io.open(ids_p, "w", encoding="utf-8") as fh:
        json.dump(ids, fh)
    return mat, ids


def semantic(release, query, limit, doc=None, heading=None, tables=False, rebuild=False):
    """The `limit` chunks nearest the query, each with its score."""
    import numpy as np

    q = np.asarray(embed_query(query), dtype=np.float32)
    q /= max(float(np.linalg.norm(q)), 1e-12)
    mat, ids = vectors(release, rebuild=rebuild)
    # Blocked, so a 457 MB float16 memmap never becomes a float32 temporary
    # of twice the size just to be multiplied by one vector.
    sims = np.empty(mat.shape[0], dtype=np.float32)
    step = 32768
    for i in range(0, mat.shape[0], step):
        block = np.asarray(mat[i:i + step], dtype=np.float32)
        sims[i:i + block.shape[0]] = block @ q
    # Over-fetch, because the filters below are applied after scoring.
    take = min(len(sims), max(limit * 40, 400) if (doc or heading or tables) else limit)
    top = np.argpartition(-sims, take - 1)[:take]
    top = top[np.argsort(-sims[top])]
    want = dict((ids[i], float(sims[i])) for i in top)

    rows = []
    for r in scan(release, lambda t: 1, doc=doc, heading=heading, tables=tables):
        sc = want.get(r["chunk_id"])
        if sc is not None:
            r["_score"] = sc
            rows.append(r)
    rows.sort(key=lambda r: -r["_score"])
    return rows[:limit]


def main():
    ap = argparse.ArgumentParser(description="Search the US doctrine corpus.")
    ap.add_argument("--find", metavar="PHRASE", help="literal phrase (case-insensitive), or a regex with --regex")
    ap.add_argument("--regex", action="store_true", help="treat --find as a regular expression")
    ap.add_argument("--doc", action="append", metavar="DESIG", help="only this manual, by designator substring (repeatable)")
    ap.add_argument("--heading", metavar="PATTERN", help="only chunks whose heading path matches this regex")
    ap.add_argument("--tables", action="store_true", help="only chunks that contain a table")
    ap.add_argument("--list", nargs="?", const="", metavar="PATTERN", help="list documents, optionally filtered")
    ap.add_argument("--show", metavar="CHUNK_ID", help="print one chunk in full")
    ap.add_argument("--full", action="store_true", help="print each hit's whole text, not an extract")
    ap.add_argument("--chars", type=int, default=320, help="extract length around the match (default 320)")
    ap.add_argument("-n", "--limit", type=int, default=12, help="most hits to print (default 12; 0 for all)")
    ap.add_argument("--release", help="a specific dated release instead of the newest")
    ap.add_argument("--semantic", action="store_true",
                    help="rank by meaning, not wording (needs VOYAGE_API_KEY in .env)")
    ap.add_argument("--export-text", metavar="FOLDER",
                    help="write the index's text, without vectors, as pieces small enough for a cloud session to fetch")
    ap.add_argument("--import", dest="import_", nargs="+", metavar="PATH",
                    help="without the index: hold the exported pieces, or parsed windows, in these files or folders")
    ap.add_argument("--rebuild-vectors", action="store_true",
                    help="rebuild the cached vector matrix --semantic uses")
    args = ap.parse_args()

    load_env()
    release = args.release or newest_release()

    if args.import_:
        import_held(release, args.import_)
        return

    if args.export_text:
        export_text(release, args.export_text)
        return

    if args.list is not None:
        rows = documents(release)
        pat = args.list.lower()
        rows = [r for r in rows if pat in r["designator"].lower() or pat in r["title"].lower()]
        rows.sort(key=lambda r: r["designator"])
        for r in rows:
            print("%-18s %-5s %5spp  %s" % (r["designator"], r["year"], r["pages"] or "?", r["title"]))
        print("\n%d document(s) · %s" % (len(rows), os.path.basename(release)))
        return

    if not args.show and not args.find:
        ap.print_help()
        return

    if args.semantic and not has_index(release):
        sys.exit("--semantic needs chunks.parquet, which is not here; search text instead.")
    left_out = coverage(release, args.doc)
    if left_out:
        sys.stderr.write(left_out + "\n")

    if args.show:
        found = None
        for r in scan(release, lambda t: 1, columns=META):
            if r["chunk_id"] == args.show:
                found = r
                break
        if not found:
            sys.exit("no chunk " + args.show)
        print(cite(found))
        print(found["heading_path"])
        print("(%s)\n" % found["chunk_id"])
        print(found["text"])
        return

    if args.semantic:
        # Ranked by meaning, so the order is the scores' and nothing else:
        # re-sorting by year here would throw away what was asked for.
        show_re = re.compile(re.escape(args.find), re.I)
        shown = semantic(release, args.find, max(1, args.limit or 12),
                         doc=args.doc, heading=args.heading, tables=args.tables,
                         rebuild=args.rebuild_vectors)
        rows = shown
    else:
        if args.regex:
            rx = re.compile(args.find, re.I | re.S)
            match = lambda t: len(rx.findall(t))
            show_re = rx
        else:
            needle = args.find.lower()
            match = lambda t: t.lower().count(needle)
            show_re = re.compile(re.escape(args.find), re.I)

        rows = list(scan(release, match, doc=args.doc, heading=args.heading, tables=args.tables))
        # Newest doctrine first -- a 2026 manual supersedes a 2017 one -- then
        # by how much the chunk is about the phrase, then in reading order.
        rows.sort(key=lambda r: (-int(r["year"] or 0), -r["_hits"], r["designator"], r["seq"]))
        shown = rows if args.limit == 0 else rows[: args.limit]
    for r in shown:
        print("=" * 78)
        print((("%.3f  " % r["_score"]) if "_score" in r else "") + cite(r))
        print(r["heading_path"] or "(no heading)")
        print("(%s)" % r["chunk_id"])
        print()
        if args.full:
            print(r["text"])
        else:
            m = show_re.search(r["text"])
            at = m.start() if m else 0
            half = max(40, args.chars // 2)
            lo = max(0, at - half)
            hi = min(len(r["text"]), at + half)
            print(("…" if lo else "") + r["text"][lo:hi].strip() + ("…" if hi < len(r["text"]) else ""))
        print()
    kinds = len(set(r["designator"] for r in shown))
    if args.semantic:
        print("%d chunk(s) nearest the query, in %d manual(s)." % (len(shown), kinds))
    else:
        print("%d chunk(s) in %d manual(s); showed %d."
              % (len(rows), len(set(r["designator"] for r in rows)), len(shown)))
    if left_out:
        # Again beside the count, where a pasted result keeps it.
        print(left_out)
    print("Chunk counts are a chunker artefact, not a measurement — quote paragraphs.")


if __name__ == "__main__":
    main()

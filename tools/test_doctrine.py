# -*- coding: utf-8 -*-
"""
tools/doctrine.py without its index: python3 -m unittest tools/test_doctrine.py

The round trip needs pyarrow, as the index itself does; the rest does not.
"""
import contextlib
import hashlib
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import doctrine  # noqa: E402

try:
    import pyarrow as pa
    import pyarrow.parquet as pq
except ImportError:
    pa = None

DOCS = "doc_id,designator,title,year,pages\nc:row1,ATP 1-1,One,2024,4\nc:row2,FM 2-2,Two,2020,2\n"


def run(release, *args):
    """The tool as called from a shell: (stdout, stderr, exit message or None)."""
    out, err, code = io.StringIO(), io.StringIO(), None
    with mock.patch.object(sys, "argv", ["doctrine.py", "--release", release] + list(args)), \
            contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        try:
            doctrine.main()
        except SystemExit as e:
            code = e.code
    return out.getvalue(), err.getvalue(), code


def window(start, end, *pages):
    return {"doc_id": "c:row1", "start": start, "end": end, "raw": {"markdown": {"pages": [
        {"page_number": i + 1, "markdown": t, "footer": "**%d** **ATP 1-1** **01 June 2024**" % (start + i + 10)}
        for i, t in enumerate(pages)]}}}


class Held(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        self.release = os.path.join(self.tmp, "release")
        os.makedirs(self.release)
        self.write("release/documents.csv", DOCS)
        self.write("release/manifest.json", json.dumps({"files": {"chunks.parquet": "none"}}))

    def write(self, name, text):
        p = os.path.join(self.tmp, name)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with io.open(p, "w", encoding="utf-8") as fh:
            fh.write(text)
        return p

    def hold(self, *windows):
        for w in windows:
            run(self.release, "--import", self.write("in/blob-%d.json" % w["start"], json.dumps(w)))

    def cited(self, words, *more):
        """The citation line of the one row holding `words`."""
        out = run(self.release, "--find", words, *more)[0].splitlines()
        self.assertIn("1 chunk(s) in 1 manual(s); showed 1.", out)
        return out[1]

    def test_a_paragraph_is_cited_by_its_number_across_a_page_break(self):
        self.hold(window(0, 2, "# Offense\n2-1. The line\n\n**2-2.** Begins", "and ends here"), window(2, 4, "", ""))
        self.assertEqual(self.cited("ends here"), "ATP 1-1 (2024) · para 2-2 · p. 10")
        self.assertNotIn("missing", run(self.release, "--find", "x")[1])

    def test_unnumbered_text_is_cited_by_the_page_it_is_on(self):
        self.hold(window(0, 2, "## Glossary\nfirst term", "second term"))
        self.assertEqual(self.cited("second term"), "ATP 1-1 (2024) · p. 11")

    def test_text_under_a_new_heading_is_never_given_the_last_paragraphs_number(self):
        self.hold(window(0, 1, "2-2. Text\n\n## Next\n\nunnumbered words"))
        self.assertEqual(self.cited("unnumbered"), "ATP 1-1 (2024) · p. 10")

    def test_text_after_a_missing_window_is_not_the_paragraph_before_it(self):
        self.hold(window(0, 1, "2-2. Text"), window(3, 4, "loose words"))
        self.assertEqual(self.cited("loose words"), "ATP 1-1 (2024) · p. 13")
        self.assertIn("2 pages missing", run(self.release, "--find", "x")[1])

    def test_a_page_the_parser_failed_on_is_missing_and_ends_the_paragraph(self):
        w = window(0, 4, "2-2. Text", "", "loose words", "")
        w["raw"]["markdown"]["pages"][1] = {"page_number": 2, "success": False, "error": "timeout"}
        self.hold(w)
        self.assertEqual(self.cited("loose words"), "ATP 1-1 (2024) · p. 12")
        self.assertIn("1 pages missing", run(self.release, "--find", "x")[1])

    def test_a_paragraph_the_parser_put_in_the_footer_is_searched_and_cited(self):
        w = window(0, 2, "2-1. One\n\n2-3. Three", "going on")
        page = w["raw"]["markdown"]["pages"][0]
        page["footer"] = "2-2. Put in the footer\n" + page["footer"]
        self.hold(w)
        self.assertEqual(self.cited("Put in the footer"), "ATP 1-1 (2024) · para 2-2 · p. 10")
        self.assertEqual(self.cited("going on"), "ATP 1-1 (2024) · p. 11")  # of 2-2 or of 2-3: not known

    def test_text_from_a_margin_is_under_no_heading_and_no_other_margins_number(self):
        w = window(0, 1, "## Supply\n2-1. One")
        w["raw"]["markdown"]["pages"][0].update(header="Carried on from the page before, and far longer than any running title would be",
                                                footer="2-2. Put in the footer\n**10**")
        self.hold(w)
        self.assertEqual(self.cited("Carried on"), "ATP 1-1 (2024) · p. 10")
        self.assertIn("p. 10\n(no heading)\n", run(self.release, "--find", "Put in the footer")[0])
        self.assertIn("0 chunk(s)", run(self.release, "--find", "footer", "--heading", "Supply")[0])

    def test_text_going_on_after_a_paragraph_in_the_header_is_not_given_the_one_before(self):
        w = window(0, 2, "2-1. One", "going on")
        w["raw"]["markdown"]["pages"][1]["header"] = "2-2. In the header"
        self.hold(w)
        self.assertEqual(self.cited("going on"), "ATP 1-1 (2024) · p. 11")

    def test_a_long_running_title_is_no_text_and_ends_no_paragraph(self):
        w = window(0, 2, "2-1. One", "going on")
        for i, page in enumerate(w["raw"]["markdown"]["pages"]):
            page["header"] = "# Chemical, Biological, Radiological, and Nuclear Defense in Large-Scale Operations"
            page["footer"] = "**%d** ATP 1-1" % (10 + i)
        self.hold(w)
        self.assertEqual(self.cited("going on"), "ATP 1-1 (2024) · para 2-1 · p. 10")
        self.assertIn("0 chunk(s)", run(self.release, "--find", "Radiological")[0])

    def test_a_heading_is_searched_even_with_nothing_under_it(self):
        self.hold(window(0, 1, "## The armorer keeps a binder\n## Next\n2-1. One"))
        self.assertEqual(self.cited("keeps a binder"), "ATP 1-1 (2024) · p. 10")

    def test_an_import_names_the_paragraphs_its_text_lacks(self):
        p = self.write("in/a.json", json.dumps(window(0, 1, "2-1. One\n\n2-4. Four")))
        self.assertIn("not found in its text: 2-2, 2-3\n", run(self.release, "--import", p)[0])

    def test_a_folder_is_read_by_what_its_files_hold_and_strangers_are_named(self):
        self.write("in/abc123.bin", json.dumps(window(0, 1, "2-2. Text")))
        self.write("in/other.json", "{}")
        out, err, _ = run(self.release, "--import", os.path.join(self.tmp, "in"))
        self.assertIn("ATP 1-1: 1 of 4 pages held", out)
        self.assertIn("other.json", err)
        self.assertIn("no such file", run(self.release, "--import", "nowhere")[2])

    def test_it_says_what_it_searched_and_stops_when_that_is_nothing(self):
        self.assertIn("No chunks.parquet", run(self.release, "--find", "x")[2])
        self.hold(window(0, 1, "2-2. Text"))
        out, err, _ = run(self.release, "--find", "absent", "--doc", "ATP 1-1", "--doc", "FM 9-9")
        for said in (out, err):
            self.assertIn("NOT the whole corpus. Searched only: ATP 1-1 (2024), 3 pages missing. Not held: FM 9-9.", said)
        self.assertIn("no text held of FM 2-2", run(self.release, "--find", "x", "--doc", "FM 2-2")[2])

    def test_a_manual_with_no_designator_goes_by_its_title(self):
        self.write("release/documents.csv", "doc_id,designator,title,year,pages\nc:row1,,Arms Room,2024,1\n")
        w = window(0, 1, "some words")
        w["raw"]["markdown"]["pages"][0]["footer"] = "**10**"
        self.hold(w)
        self.assertEqual(self.cited("some words", "--doc", "arms"), "Arms Room (2024) · p. 10")

    def index(self, n=40):
        """A made-up index of `n` chunks, recorded in the manifest."""
        rows = [dict(zip(doctrine.META, ["c:row1#%05d" % i, "c:row1", i, "ATP 1-1", "One", "2024", "H > %d" % (i % 3),
                                         "1-%d" % i, "1-%d" % i, "1-%d" % i, None, i, i % 2 == 0]),
                     text="base of fire %d — “quoted”\u2028 line\nnext | cell" % i, embedding=[0.5, 0.5]) for i in range(n)]
        path = os.path.join(self.release, "chunks.parquet")
        pq.write_table(pa.Table.from_pylist(rows), path)
        with open(path, "rb") as fh:
            sha = hashlib.sha256(fh.read()).hexdigest()
        self.write("release/manifest.json", json.dumps({"files": {"chunks.parquet": sha}}))
        return path

    def export(self, folder, **how):
        """The pieces, under names a connector might give them."""
        d = os.path.join(self.tmp, folder)
        with contextlib.redirect_stdout(io.StringIO()):
            doctrine.export_text(self.release, d, **how)
        return [shutil.copy(os.path.join(d, n), os.path.join(self.tmp, "%s-%d.bin" % (folder, -i))) for i, n in enumerate(sorted(os.listdir(d)))]

    @unittest.skipUnless(pa, "needs pyarrow")
    def test_the_exported_text_is_searched_exactly_as_the_index_is(self):
        index = self.index()
        asked = [["--find", "fire", "-n", "0", "--full"], ["--find", "fire 1\\d", "--regex", "--tables"],
                 ["--find", "base", "--heading", "> 2", "--doc", "1-1"], ["--show", "c:row1#00007"]]
        want = [run(self.release, *a) for a in asked]
        blobs = self.export("pieces", piece_bytes=2500)
        self.assertGreater(len(blobs), 2)
        os.remove(index)
        run(self.release, "--import", *blobs[:-1])
        self.assertIn("NOT the whole corpus", run(self.release, "--find", "fire")[0])
        run(self.release, "--import", blobs[-1])
        self.assertEqual([run(self.release, *a) for a in asked], want)
        held = doctrine.text_pieces(self.release)[-1][0]
        with io.open(held, encoding="utf-8", newline="\n") as fh:
            lines = fh.readlines()
        with io.open(held, "w", encoding="utf-8", newline="\n") as fh:
            fh.writelines(lines[:-1])
        self.assertIn("is damaged", run(self.release, "--find", "fire")[2])
        self.write("release/manifest.json", json.dumps({"files": {"chunks.parquet": "another"}}))
        self.assertIn("another index", run(self.release, "--import", blobs[0])[2])

    @unittest.skipUnless(pa, "needs pyarrow")
    def test_an_index_that_is_not_the_recorded_one_is_not_exported_as_it(self):
        self.index()
        self.write("release/manifest.json", json.dumps({"files": {"chunks.parquet": "another"}}))
        self.assertIn("sha256 differs", run(self.release, "--export-text", os.path.join(self.tmp, "p"))[2])

    @unittest.skipUnless(pa, "needs pyarrow")
    def test_pieces_too_big_to_fetch_are_split_again(self):
        self.index()
        blobs = self.export("small", limit=700)
        self.assertGreater(len(blobs), 1)
        self.assertLessEqual(max(os.path.getsize(b) for b in blobs), 700)

    @unittest.skipUnless(pa, "needs pyarrow")
    def test_pieces_of_two_splits_are_never_read_together(self):
        index = self.index()
        a, b = self.export("a", piece_bytes=4000), self.export("b", piece_bytes=4100)
        self.assertEqual(len(a), len(b))
        os.remove(index)
        run(self.release, "--import", *(a[:1] + b[1:]))
        self.assertIn("NOT the whole corpus", run(self.release, "--find", "fire")[0])

    @unittest.skipUnless(pa, "needs pyarrow")
    def test_a_manual_held_alone_is_still_searched_beside_part_of_the_corpus(self):
        index = self.index()
        blobs = self.export("pieces", piece_bytes=2500)
        os.remove(index)
        w = window(0, 2, "2-1. Held alone", "")
        w["doc_id"] = "c:row2"
        self.hold(w)
        run(self.release, "--import", blobs[0])
        self.assertIn("para 2-1", self.cited("Held alone"))


if __name__ == "__main__":
    unittest.main()

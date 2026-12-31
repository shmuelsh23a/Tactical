import { useEffect, useRef, type RefObject } from "react";
import type { Point } from "../engine/index.js";
import { pinchedView, type MapViewBox } from "./mapZoom.js";

/**
 * Two fingers zoom and move a map (the author, 2026-12-26: "lets do pinch
 * zoom"), the battle map and the chart's tab alike. One finger does what it
 * did; a second one turns the press into a pinch: `onStart` lets the map drop
 * what the first finger began (a drag, a point about to be drawn, an edit),
 * and from then until the last finger lifts no touch reaches the map's own
 * handlers, so a pinch never ends in a click, an order or a point.
 *
 * The listeners are the element's own, in the capture phase, so they run
 * before React's (which listens at the root, after the event has passed).
 */
export function usePinch(
  svgRef: RefObject<SVGSVGElement | null>,
  view: MapViewBox,
  setView: (v: MapViewBox) => void,
  width: number,
  height: number,
  onStart: () => void,
): void {
  // The latest of each, read by listeners attached once.
  const latest = useRef({ view, setView, width, height, onStart });
  latest.current = { view, setView, width, height, onStart };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const touches = new Map<number, Point>();
    let pinch: { a: number; b: number; v0: MapViewBox; mid0: Point; per0: number; d0: number } | null = null;
    /** From the second finger down until the last one lifts: nothing reaches the map. */
    let swallowing = false;
    /** Set for a moment after a pinch's last finger lifts, while its click may still come. */
    let clickAfter = 0;

    const fromMiddle = (p: Point): Point => {
      const r = svg.getBoundingClientRect();
      return { x: p.x - (r.left + r.width / 2), y: p.y - (r.top + r.height / 2) };
    };
    const begin = () => {
      const [a, b] = [...touches.keys()];
      const pa = touches.get(a!)!;
      const pb = touches.get(b!)!;
      const { view: v0 } = latest.current;
      const r = svg.getBoundingClientRect();
      const per0 = Math.max(v0.w / r.width, v0.h / r.height);
      const m = fromMiddle({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 });
      pinch = { a: a!, b: b!, v0, per0, d0: Math.max(1, Math.hypot(pa.x - pb.x, pa.y - pb.y)), mid0: { x: v0.x + v0.w / 2 + m.x * per0, y: v0.y + v0.h / 2 + m.y * per0 } };
      swallowing = true;
      latest.current.onStart();
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2 && !pinch) begin();
      if (swallowing) {
        e.stopPropagation();
        try {
          svg.setPointerCapture(e.pointerId);
        } catch {
          // A pointer the browser no longer tracks: the pinch goes on without the capture.
        }
      }
    };
    const move = (e: PointerEvent) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!swallowing) return;
      e.stopPropagation();
      if (!pinch) return;
      const pa = touches.get(pinch.a);
      const pb = touches.get(pinch.b);
      if (!pa || !pb) return;
      const { setView, width, height } = latest.current;
      const spread = Math.hypot(pa.x - pb.x, pa.y - pb.y) / pinch.d0;
      setView(pinchedView(pinch.v0, pinch.mid0, fromMiddle({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }), pinch.per0, spread, width, height));
    };
    const up = (e: PointerEvent) => {
      if (!touches.delete(e.pointerId)) return;
      // A finger lifted ends the pinch; the one left down moves nothing until it too lifts.
      if (pinch && (e.pointerId === pinch.a || e.pointerId === pinch.b)) pinch = null;
      if (!swallowing) return;
      e.stopPropagation();
      if (touches.size > 0) return;
      swallowing = false;
      // The click a browser may send after the last finger lifts is the pinch's, not a tap on the map:
      // it comes straight after, or not at all.
      clickAfter = window.setTimeout(() => (clickAfter = 0), 400);
    };
    const click = (e: MouseEvent) => {
      if (!swallowing && !clickAfter) return;
      window.clearTimeout(clickAfter);
      clickAfter = 0;
      e.stopPropagation();
      e.preventDefault();
    };

    // Over the whole map one finger may scroll the page (touch-action: pan-x pan-y), and a browser could take two
    // fingers moving together for a scroll as well, cancelling the pinch: while two are down, the page does not move.
    const holdPage = (e: TouchEvent) => {
      if (e.touches.length >= 2) e.preventDefault();
    };
    svg.addEventListener("touchmove", holdPage, { passive: false });
    svg.addEventListener("pointerdown", down, true);
    svg.addEventListener("pointermove", move, true);
    svg.addEventListener("pointerup", up, true);
    svg.addEventListener("pointercancel", up, true);
    svg.addEventListener("click", click, true);
    return () => {
      svg.removeEventListener("touchmove", holdPage);
      svg.removeEventListener("pointerdown", down, true);
      svg.removeEventListener("pointermove", move, true);
      svg.removeEventListener("pointerup", up, true);
      svg.removeEventListener("pointercancel", up, true);
      window.clearTimeout(clickAfter);
      svg.removeEventListener("click", click, true);
    };
  }, [svgRef]);
}

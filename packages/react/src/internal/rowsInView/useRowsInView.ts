import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { hostOf } from "../hostOf.js";
import { OVERSCAN, placesToDraw, rangeInView } from "./range.js";
import type { ListView, RowRange } from "./range.js";

/** The height of the view until a browser has drawn the list, and on a server. */
const FIRST_VIEW = 800;

/** What is around `root` and hides what does not fit in it, up to a dialog or a popup:
 * those are drawn over the page, whatever is around them. `around` is everything a
 * scroll of which moves `root`, and `scrollers` those of it that a person can scroll,
 * from the inside out. */
function surroundings(root: HTMLElement): { clips: Element[]; scrollers: Element[]; around: Set<EventTarget> } {
  const clips: Element[] = [];
  const scrollers: Element[] = [];
  const around = new Set<EventTarget>([root.ownerDocument]);
  const { position } = getComputedStyle(root);
  let loose = position === "fixed";
  // Past an absolutely positioned element only what it is placed against counts.
  let placed = position === "absolute";
  for (let el = root.parentElement ?? hostOf(root); el !== null; el = el.parentElement ?? hostOf(el)) {
    around.add(el);
    if (loose) continue;
    const style = getComputedStyle(el);
    if (placed && style.position === "static") continue;
    // The page itself scrolls for these two, and the window is what shows it.
    if (style.overflowY !== "visible" && el !== el.ownerDocument.body && el !== el.ownerDocument.documentElement) {
      clips.push(el);
      if (style.overflowY === "auto" || style.overflowY === "scroll") scrollers.push(el);
    }
    placed = style.position === "absolute";
    loose = style.position === "fixed";
  }
  const page = root.ownerDocument.scrollingElement;
  if (!loose && page) scrollers.push(page);
  return { clips, scrollers, around };
}

/** What is seen of `root`, in its own px: an element that scales it, as an
 * animation may, scales what is measured on the screen. */
function viewOf(root: HTMLElement, clips: readonly Element[]): Pick<ListView, "top" | "height"> {
  const box = root.getBoundingClientRect();
  let top = 0;
  let bottom = root.ownerDocument.defaultView?.innerHeight ?? FIRST_VIEW;
  for (const clip of clips) {
    const edge = clip.getBoundingClientRect();
    top = Math.max(top, edge.top);
    bottom = Math.min(bottom, edge.bottom);
  }
  const scale = root.offsetHeight > 0 ? box.height / root.offsetHeight : 1;
  return { top: (top - box.top) / scale, height: Math.max(0, bottom - top) / scale };
}

export interface RowsInViewOptions {
  /** The element that holds the rows and nothing else with a height. */
  root: RefObject<HTMLElement | null>;
  count: number;
  /** px of a row, until one has been measured. */
  estimate: number;
  /** The rows that are drawn, to measure them. */
  drawnIn: (root: HTMLElement) => HTMLElement[];
  /** What the style sheet says of a row's height, in any words. When it changes, with
   * the density say, the rows are measured afresh. */
  ruleIn: (root: HTMLElement) => string;
  /** An attribute of `root` that gives every row the height `size`. It is left out
   * while the rows are measured. */
  evenBy: string;
  /** The place of a row that stays drawn wherever the view is; -1 for none. */
  kept: number;
  /** How many rows are drawn past the view on either side. @default 6 */
  overscan?: number;
}

export interface RowsInView {
  /** The places to draw, in order. */
  places: number[];
  /** px of a row. A place that is left out keeps this much room. */
  size: number;
  /** Not every row is that high by itself: set `evenBy`. */
  uneven: boolean;
  /** Draws a row that is not in view, at once, so that it can be scrolled to. */
  reveal: (index: number) => void;
  /** Looks again, for a `kept` that has changed outside React. */
  refresh: () => void;
  /** Measures the rows and draws those in view, at once: for a list that has just been
   * shown, before the browser paints it. Not from an effect or a render. */
  settle: () => void;
}

/** Draws only the rows of a long list that are in view (D221). It works out what is
 * seen of `root` inside everything that scrolls around it, and renders again when
 * the rows that are drawn no longer cover that. */
export function useRowsInView({ root, count, estimate, drawnIn, ruleIn, evenBy, kept, overscan = OVERSCAN }: RowsInViewOptions): RowsInView {
  const [measured, setMeasured] = useState<{ size: number; low: number; rule: string; estimate: number } | null>(null);
  // A new size, or a height the app sets, is a new start.
  const known = measured?.estimate === estimate ? measured : null;
  const size = known?.size ?? estimate;
  const uneven = known !== null && known.low < size - 0.01;
  const [range, setRange] = useState<RowRange>(() => rangeInView({ top: 0, height: FIRST_VIEW, size: estimate, count }, undefined, overscan));
  const [, redraw] = useState(0);
  const latest = useRef({ size, known, count, range, estimate, drawnIn, ruleIn });
  useLayoutEffect(() => {
    latest.current = { size, known, count, range, estimate, drawnIn, ruleIn };
  });
  const clips = useRef<Element[]>([]);
  const scrollers = useRef<Element[]>([]);
  const revealing = useRef(false);
  /** What was seen when it was last looked at. */
  const seen = useRef<Pick<ListView, "top" | "height">>({ top: 0, height: FIRST_VIEW });

  /** Measures the rows that are drawn: the highest one sets the height of all, or the
   * places would not fit them. True when that is not the height in use. */
  const measure = useCallback((): boolean => {
    const el = root.current;
    if (!el) return false;
    const now = latest.current;
    const { known } = now;
    const rule = now.ruleIn(el);
    const same = known?.rule === rule;
    // Under the same rule a row that is higher than the rest still shows.
    const evened = !same && el.hasAttribute(evenBy);
    if (evened) el.removeAttribute(evenBy);
    // A closed tab has rows of no height.
    const heights = now.drawnIn(el).map((row) => Number.parseFloat(getComputedStyle(row).height)).filter((height) => height > 0);
    if (evened) el.setAttribute(evenBy, "");
    if (heights.length === 0) return false;
    // It only grows under one rule: a high row that has been scrolled away comes back,
    // and a size that followed what is in view would change what is in view.
    const most = Math.max(...heights, same ? known.size : 0);
    const low = Math.min(...heights, same ? known.low : Infinity);
    if (same && Math.abs(most - known.size) < 0.01 && Math.abs(low - known.low) < 0.01) return false;
    // An app may have scrolled in the same moment. The places are still the old ones.
    if (same) seen.current = viewOf(el, clips.current);
    setMeasured({ size: most, low, rule, estimate: now.estimate });
    return Math.abs(most - now.size) >= 0.01;
  }, [root, evenBy]);

  const look = useCallback((sync: boolean) => {
    const el = root.current;
    if (!el) return;
    const now = latest.current;
    let view = seen.current;
    // In a closed tab nothing has a height, and it opens where it was.
    if (el.getBoundingClientRect().height > 0) {
      view = viewOf(el, clips.current);
      // Not while the rows have a new height and their places the old one.
      if (now.known === null || now.known.rule === now.ruleIn(el)) seen.current = view;
    }
    const next = rangeInView({ ...view, size: now.size, count: now.count }, now.range, overscan);
    if (next === now.range) return;
    if (sync) flushSync(() => setRange(next));
    else setRange(next);
  }, [root, overscan]);

  useLayoutEffect(() => {
    const el = root.current!;
    const page = el.ownerDocument.defaultView!;
    let around = new Set<EventTarget>();
    let watched: Element[] = [];
    let frame = 0;

    const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => {
      survey();
      // In the next frame: what a row's height changes is what is being observed.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        flushSync(measure);
        look(true);
      });
    });
    const survey = () => {
      const now = surroundings(el);
      around = now.around;
      clips.current = now.clips;
      scrollers.current = now.scrollers;
      // What it stands in too: a header gets lower with the density, and rows that have
      // been made even do not.
      const next = [...new Set([el, el.parentElement ?? el, ...now.clips])];
      if (next.length === watched.length && next.every((box, i) => box === watched[i])) return;
      for (const box of watched) sizes?.unobserve(box);
      for (const box of next) sizes?.observe(box);
      watched = next;
    };
    // At once, in the frame that shows it, or the space past the rows would be seen.
    const onScroll = (event: Event) => {
      if (around.has(event.target!)) look(true);
    };
    const onResize = () => {
      survey();
      look(true);
    };

    survey();
    // A scroll does not bubble, but it can be caught on its way down; not from outside
    // a shadow tree.
    const trees = new Set<Node>([el.ownerDocument]);
    for (let host: Element | null = el; host !== null; host = hostOf(host)) trees.add(host.getRootNode());
    for (const tree of trees) tree.addEventListener("scroll", onScroll, { capture: true, passive: true });
    page.addEventListener("resize", onResize);
    return () => {
      for (const tree of trees) tree.removeEventListener("scroll", onScroll, { capture: true });
      page.removeEventListener("resize", onResize);
      sizes?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [root, look, measure]);

  // Another height for every row moves them all. The row that was at the top stays there,
  // or the one with the focus where it was. Only what scrolls the list is moved: a page
  // around it was not moved by the rows either.
  const placedBy = useRef(size);
  useLayoutEffect(() => {
    const was = placedBy.current;
    placedBy.current = size;
    if (was === size) return;
    const { top, height } = seen.current;
    const scroller = scrollers.current.find((box) => box.scrollHeight > box.clientHeight);
    if (!scroller || (height <= 0 && scroller !== scroller.ownerDocument.scrollingElement)) return;
    const now = viewOf(root.current!, clips.current).top;
    // Someone has gone back to its start meanwhile.
    if (top > 0 && now <= 0) return;
    const held = kept >= 0 && kept * was >= top - 1 && (kept + 1) * was <= top + height + 1;
    if (!held && top <= 0) return;
    // By its lower edge in the lower half, so that it does not grow out of view. A view
    // past the end of the list stays as far past it.
    const place = !held ? Math.min(top / was, count) : (kept + 0.5) * was > top + height / 2 ? kept + 1 : kept;
    const rest = top + place * (size - was) - now;
    if (Math.abs(rest) >= 0.5) scroller.scrollTo({ top: scroller.scrollTop + rest, behavior: "instant" });
  }, [root, size, kept, count]);

  // Before the first paint, and when other rows are drawn. Not after every render: a
  // list that is sorted 60 times a second is not measured for it.
  useLayoutEffect(() => {
    // A row that was asked for is not in view yet.
    if (!measure() && !revealing.current) look(false);
  }, [estimate, size, count, range, measure, look]);

  // Something above the list got lower, so that it moved with no scroll and no size of
  // its own: the room of rows that are not drawn comes into view.
  useLayoutEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const el = root.current!;
    const rows = new Set<Element>(latest.current.drawnIn(el));
    const gaps = [...el.children].filter((child) => !rows.has(child));
    const inSight = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) look(true);
    });
    for (const gap of gaps) inSight.observe(gap);
    return () => inSight.disconnect();
  }, [root, range, kept, count, look]);

  const reveal = useCallback((index: number) => {
    const { count, range } = latest.current;
    if (index < 0 || index >= count || (index >= range.first && index < range.last)) return;
    // As many as a view either side: Page Down looks at each row on its way.
    const reach = Math.max(range.last - range.first, OVERSCAN);
    revealing.current = true;
    flushSync(() => setRange({ first: Math.max(0, index - reach), last: Math.min(count, index + reach + 1) }));
    // If nothing scrolls there after all, back to what is in view.
    requestAnimationFrame(() => {
      revealing.current = false;
      look(true);
    });
  }, [look]);

  const refresh = useCallback(() => redraw((n) => n + 1), []);

  const settle = useCallback(() => {
    flushSync(measure);
    look(true);
  }, [measure, look]);

  return { places: placesToDraw(range, kept, count), size, uneven, reveal, refresh, settle };
}

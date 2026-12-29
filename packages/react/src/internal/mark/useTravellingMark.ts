import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { afterNextFrame } from "../afterNextFrame.js";
import { at, wayOf } from "./way.js";
import type { Edges } from "./way.js";

/** While a mark is on its way. On the chosen item `awaited`, when the stylesheet leaves
 * its own mark out, then for a moment `landed`, when it takes its look at once. On the
 * item it comes from `left`. On the row `row`. */
const STATE = "data-psi-mark";

/** Where a mark stands on an item, in the window's px. `across` is the edge along the
 * row, by which two items are known to be in the same one. */
export interface Stand extends Edges {
  across: number;
}

/** One piece of the drawing and what it looks like when the mark is at `edges`. */
export interface Moving {
  element: HTMLElement;
  look: (edges: Edges) => Keyframe;
}

export interface MarkKind {
  /** Everything the mark can stand on. */
  items: string;
  /** The chosen one of them. */
  chosen: string;
  /** The attributes that say so. */
  attributes: string[];
  stand: (item: HTMLElement) => Stand | null;
  /** The mark is drawn with text, which a browser does not move to whole pixels as it
   * does a box. */
  withText?: boolean;
  /** The empty drawing. Its place in the page is where px are counted from, and its
   * `transition` names the duration and the easing. */
  element: (row: HTMLElement) => HTMLElement;
  /** Fills the drawing for a way that ends at `to`, or says that it cannot be drawn. */
  draw: (trip: {
    row: HTMLElement;
    element: HTMLElement;
    item: HTMLElement;
    to: Edges;
    /** The window's px for one of the row's. */
    scale: number;
    /** Where the browser paints the edge of a box. */
    whole: (edge: number) => number;
    /** Aborted when the mark has arrived. */
    signal: AbortSignal;
  }) => Moving[] | null;
}

interface Trip {
  /** Where the mark is now, from the drawing's own place. Null once it has arrived. */
  now: () => Edges | null;
  items: HTMLElement[];
  end: () => void;
}

const MOVES = "screen and (prefers-reduced-motion: no-preference) and (forced-colors: none)";
const STEP = 8; // ms, two frames of a 240Hz screen

const sampled = new Map<string, number[]>();

/** The values of an easing, `linear()` and a theme's own included, as the browser
 * works them out. */
function samplesOf(element: HTMLElement, duration: number, easing: string): number[] {
  const key = `${duration} ${easing}`;
  let samples = sampled.get(key);
  if (!samples) {
    const steps = Math.ceil(duration / STEP);
    const probe = element.animate(null, { duration, easing, fill: "both" });
    probe.pause();
    samples = Array.from({ length: steps + 1 }, (_, i) => {
      probe.currentTime = (duration * i) / steps;
      return probe.effect!.getComputedTiming().progress ?? 1;
    });
    samples[steps] = 1;
    probe.cancel();
    sampled.set(key, samples);
  }
  return samples;
}

/** The first of a computed list of times, in ms. */
const ms = (time: string) => Number.parseFloat(time) * (/^[\d.]+ms/.test(time) ? 1 : 1000) || 0;

/** A computed list of easings, without what follows the first one. */
function firstEasing(list: string): string {
  let depth = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === "(") depth++;
    else if (list[i] === ")") depth--;
    else if (list[i] === "," && depth === 0) return list.slice(0, i);
  }
  return list;
}

function depart(row: HTMLElement, kind: MarkKind, from: HTMLElement, item: HTMLElement, halfway: Edges | null): Trip | null {
  if (document.visibilityState === "hidden" || !window.matchMedia?.(MOVES).matches) return null;
  const target = kind.stand(item);
  const source = kind.stand(from);
  // Not laid out, or in another line of a row that wraps.
  if (!target || !source || Math.abs(target.across - source.across) > 1) return null;

  const items = Array.from(row.querySelectorAll<HTMLElement>(kind.items));
  const element = kind.element(row);
  element.setAttribute("aria-hidden", "true");
  row.setAttribute(STATE, "row");
  row.append(element);
  const { transitionDuration, transitionTimingFunction } = getComputedStyle(element);
  const duration = ms(transitionDuration);

  // px of the window to px of the row, which an ancestor may have scaled. `offsetWidth`
  // is rounded, so a difference under a pixel is no scale.
  const { width } = row.getBoundingClientRect();
  const scale = Math.abs(width - row.offsetWidth) < 1 ? 1 : width / row.offsetWidth;
  const origin = kind.stand(element) ?? { start: 0, end: 0 };
  const own = ({ start, end }: Edges): Edges => ({ start: (start - origin.start) / scale, end: (end - origin.start) / scale });
  // A box is painted on whole pixels and a moving one is not: land where the box is.
  const whole = (n: number) =>
    scale === 1 && !kind.withText ? Math.round(n * devicePixelRatio) / devicePixelRatio : n;
  const to = own({ start: whole(target.start), end: whole(target.end) });
  const measured = items.map(kind.stand);
  const stands = measured.filter((stand) => stand !== null).map(own);
  const walls = {
    start: Math.min(to.start, ...stands.map(({ start }) => start)),
    end: Math.max(to.end, ...stands.map(({ end }) => end)),
  };

  const leaving = new AbortController();
  const without = () => {
    leaving.abort();
    element.remove();
    row.removeAttribute(STATE);
    return null;
  };
  let way: Edges[];
  let moves: Animation[];
  try {
    const parts = duration > 0 ? kind.draw({ row, element, item, to, scale, whole, signal: leaving.signal }) : null;
    if (!parts) return without();
    way = wayOf(halfway ?? own(source), to, walls, samplesOf(element, duration, firstEasing(transitionTimingFunction)));
    moves = parts.map((part) => part.element.animate(way.map(part.look), { duration, fill: "both" }));
  } catch {
    // A browser that cannot read the easing: the mark is simply at its new place.
    return without();
  }
  from.setAttribute(STATE, "left");
  item.setAttribute(STATE, "awaited");

  let over = false;
  const trip: Trip = {
    items,
    now: () => (over ? null : at(way, moves[0]!.effect!.getComputedTiming().progress ?? 0)),
    end: () => {
      if (over) return;
      over = true;
      cancelAnimationFrame(frame);
      leaving.abort();
      element.remove();
      row.removeAttribute(STATE);
      from.removeAttribute(STATE);
      // Its own look at once: the colour it had on the way must not fade now.
      item.setAttribute(STATE, "landed");
      void getComputedStyle(item).color;
      item.removeAttribute(STATE);
    },
  };
  moves[0]!.onfinish = trip.end;
  moves[0]!.oncancel = trip.end; // by an app that stops all that moves

  // Another place or width of anything here, from the window, a font, a longer label or
  // a wider neighbour, and the drawing is in the wrong place. Asked before each frame:
  // the browser reports no size of a link in a line of text, and a place of nothing. A
  // list that scrolls takes the drawing along.
  const inRow = (stands: (Stand | null)[], size: number) => {
    const { left, top } = row.getBoundingClientRect();
    const x = left - row.scrollLeft * scale * size;
    const y = top - row.scrollTop * scale * size;
    const [along, across] = element.dataset.orientation === "vertical" ? [y, x] : [x, y];
    return stands.map((one) => one && [one.start - along, one.end - along, one.across - across].map((n) => n / size));
  };
  const box = row.offsetWidth;
  const before = inRow(measured, 1);
  const still = () => {
    // A popup that is still opening makes the row larger, and the drawing with it.
    const size = row.offsetWidth === box ? row.getBoundingClientRect().width / width : 1;
    return inRow(items.map(kind.stand), size).every((is, i) => {
      const was = before[i];
      return is && was ? is.every((n, k) => Math.abs(n - was[k]!) < 0.5) : is === was;
    });
  };
  let frame = requestAnimationFrame(function look() {
    if (still()) frame = requestAnimationFrame(look);
    else trip.end();
  });
  return trip;
}

/** Sees each new choice in `row`, until it is stopped. */
function watch(row: HTMLElement, kind: MarkKind): () => void {
  const chosen = () => {
    const all = row.querySelectorAll<HTMLElement>(kind.chosen);
    return all.length === 1 ? all[0]! : null;
  };
  let now = chosen();
  let trip: Trip | null = null;
  const stop = () => {
    trip?.end();
    trip = null;
  };

  const observer = new MutationObserver(() => {
    const next = chosen();
    if (next === now) {
      // An item came, went or moved: the way is another one.
      if (trip) {
        const items = row.querySelectorAll(kind.items);
        if (items.length !== trip.items.length || trip.items.some((item, i) => item !== items[i])) stop();
      }
      return;
    }
    const from = now;
    const halfway = trip?.now() ?? null;
    now = next;
    stop();
    if (settled && from && next && row.contains(from)) trip = depart(row, kind, from, next, halfway);
  });
  observer.observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: kind.attributes });

  // What an app corrects as the page wakes up, such as a choice it had saved, is no
  // choice of anybody's: two frames.
  let settled = false;
  let cancel = afterNextFrame(document, () => {
    cancel = afterNextFrame(document, () => (settled = true));
  });

  return () => {
    cancel();
    observer.disconnect();
    stop();
  };
}

/** Lets the mark of the chosen item travel to a new choice (D230).
 *
 * At rest there is nothing here: each item draws its own mark, from the server's HTML
 * on, in print and in forced colours. A change of choice puts a drawing of the mark into the
 * row, moves that, and takes it out when it arrives.
 *
 * It follows the attributes in the page and not a value in React: in a `NavBar` the
 * links are the app's, and change without it. Its callback runs before the browser
 * draws. Only a new choice moves the mark, since nothing else changes those. */
export function useTravellingMark(rowRef: RefObject<HTMLElement | null>, kind: MarkKind) {
  const watched = useRef<{ row: HTMLElement; stop: () => void } | null>(null);

  // No dependency list on purpose: the ref can get another element, as when a
  // `SegmentedControl` gets a box around it.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (row === (watched.current?.row ?? null)) return;
    watched.current?.stop();
    const able = row && typeof MutationObserver !== "undefined" && typeof row.animate === "function";
    watched.current = able ? { row, stop: watch(row, kind) } : null;
  });

  useLayoutEffect(
    () => () => {
      watched.current?.stop();
      watched.current = null;
    },
    [],
  );
}

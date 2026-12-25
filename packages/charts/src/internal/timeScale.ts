import { parseTime } from "@handamade/psi-react";
import type { Cell, Column, TimeSpan, TypedTable } from "../types";
import { cellAt } from "./columns";
import { asFormats, namesInstant, type Formats } from "./format";
import { clocks, FINEST } from "./timeAxis";
import type { DevWarning } from "./useDevWarnings";

/** Two instants, in milliseconds since 1970. */
export interface Span {
  from: number;
  to: number;
}

/** A time column that can be drawn at its own time (D214). */
export interface TimeRows {
  /** Each row's instant, in milliseconds since 1970; null when its time cannot be read. */
  instants: (number | null)[];
  first: number;
  last: number;
  /** The usual distance between two rows: the median. */
  step: number;
  grain: "hour" | "minute" | "second";
  /** The closed spans with no row inside, in order and apart. */
  closed: Span[];
  /** What the column's clock shows at an instant, as `parseTime`'s `wall`. */
  toWall(instant: number): number;
  /** The instant at which the clock shows it, or null in the hour a clock change skips. */
  toInstant(wall: number): number | null;
}

/** Where each row stands on an axis `length` px long. */
export interface TimeScale {
  x(instant: number): number;
  at(i: number): number;
  /** The width of one usual step. */
  slot: number;
  /** From half the way to the row before, to half the way to the next. Empty for a row that is not placed. */
  hit(i: number): [number, number];
  /** False for a row whose time cannot be read: it has a place for the keys, and nothing to draw. */
  placed(i: number): boolean;
  /** Whether a line goes on from the row before. */
  joined(i: number): boolean;
  /** The closed spans that are cut. One that would be no narrower stays as it is. */
  cuts: Span[];
  /** The middle of each cut that has room for its mark. */
  marks: number[];
}

/** What a cut keeps beside one step: the row before it and the row after it never touch. */
const CUT = 16;
const MARK_GAP = 8;
/** Of the usual step. One missing row is a gap, and one that is late is not. */
const GAP = 1.5;

const UTC = { grain: "second", timeZone: "UTC" } as const;
const quoted = (cell: Cell) => `"${String(cell)}"`;

/** The rows' instants and the closed spans, or null when the rows have to be evenly spaced, with what to say about it (D214). */
export function readTimes(data: TypedTable, x: string, column: Column, formats: Formats, closed: TimeSpan[] = []): { times: TimeRows | null; warnings: DevWarning[] } {
  const cells = data.rows.map((row) => cellAt(row, x));
  const clock = clocks(data, x, column, formats);
  if (!clock) {
    const readable = column.kind !== "time" || cells.some((cell) => parseTime(cell, column) !== null);
    return {
      times: null,
      warnings: readable && cells.length > 0 ? [`Psi charts: spacing="time" needs times within a day, and column "${x}" has none. The rows are evenly spaced.`] : [],
    };
  }
  const instants = cells.map((cell) => parseTime(cell, UTC)?.wall ?? null);
  const known = instants.filter((t) => t !== null);
  const steps: number[] = [];
  let before: number | null = null;
  for (const [i, t] of instants.entries()) {
    if (t === null) continue;
    if (before !== null && t < before) {
      return {
        times: null,
        warnings: [{ once: "order", text: `Psi charts: spacing="time" needs rows in order of time, and row ${i} is earlier than the row before it. The rows are evenly spaced.` }],
      };
    }
    if (before !== null && t > before) steps.push(t - before);
    before = t;
  }
  steps.sort((a, b) => a - b);

  const zone = { grain: "second", timeZone: column.timeZone } as const;
  // A column of clock times has no zone: its clock is its instants.
  const zoned = cells.some((cell) => namesInstant(cell));
  const toWall = (t: number) => (zoned ? (parseTime(t, zone, asFormats(formats))?.wall ?? t) : t);
  const toInstant = (wall: number) => {
    const near = wall - (toWall(wall) - wall);
    const t = wall - (toWall(near) - near);
    return toWall(t) === wall ? t : toWall(near) === wall ? near : null;
  };

  const first = known[0]!;
  const last = known.at(-1)!;
  const warnings: DevWarning[] = [];
  const read = (cell: string | number) => {
    const t = parseTime(cell, UTC)?.wall ?? null;
    return t === null || namesInstant(cell) ? t : toInstant(t);
  };
  const spans: Span[] = [];
  for (const span of closed) {
    const [from, to] = [read(span.from), read(span.to)];
    const say = (text: string) => warnings.push({ once: `closed ${span.from} ${span.to}`, text: `Psi charts: ${text}` });
    const named = `the closed span from ${quoted(span.from)} to ${quoted(span.to)}`;
    if (from === null || to === null) {
      say(`${named} cannot be read, and is not cut. Write its ends as the cells of "${x}".`);
      continue;
    }
    if (to <= from) {
      say(`${named} ends before it starts, and is not cut.`);
      continue;
    }
    const inside = instants.findIndex((t) => t !== null && t > from && t < to);
    if (inside >= 0) say(`row ${inside} is inside ${named}, so the span is drawn at its real width.`);
    else if (from >= first && to <= last) spans.push({ from, to });
  }
  spans.sort((a, b) => a.from - b.from);
  const apart: Span[] = [];
  for (const span of spans) {
    const previous = apart.at(-1);
    if (previous && (span.from < previous.to || (span.from === previous.to && !known.includes(span.from)))) previous.to = Math.max(previous.to, span.to);
    else apart.push({ ...span });
  }
  const step = steps.length > 0 ? steps[Math.floor((steps.length - 1) / 2)]! : FINEST[clock.grain]!;
  return { times: { instants, first, last, step, grain: clock.grain, closed: apart, toWall, toInstant }, warnings };
}

/** The time scale a chart asked for with `spacing="time"`, once it knows how long its axis is, or null for evenly spaced rows. */
export function askedTimes(data: TypedTable, x: string, column: Column, formats: Formats, props: { spacing?: "even" | "time"; closed?: TimeSpan[] }): { times: TimeRows | null; warnings: DevWarning[] } {
  if (props.spacing === "time") return readTimes(data, x, column, formats, props.closed);
  const idle = props.closed !== undefined && props.closed.length > 0;
  return { times: null, warnings: idle ? ['Psi charts: `closed` cuts hours out of a time axis, and does nothing without spacing="time".'] : [] };
}

export function timeScale(times: TimeRows, length: number): TimeScale {
  const { instants, first, last, step, closed } = times;
  const lengthOf = (span: Span) => span.to - span.from;
  // A cut is one step and its own px wide. Leaving out one that is not worth it makes every other step narrower, so ask again.
  let cuts = closed;
  let own = 0;
  let perMs = 0;
  for (;;) {
    own = cuts.length > 0 ? Math.min(CUT, length / 3 / cuts.length) : 0;
    const open = last - first + step - cuts.reduce((sum, cut) => sum + lengthOf(cut) - step, 0);
    perMs = (length - own * cuts.length) / open;
    const worth = cuts.filter((cut) => (lengthOf(cut) - step) * perMs > own);
    if (worth.length === cuts.length) break;
    cuts = worth;
  }
  const slot = step * perMs;
  const cutWidth = slot + own;
  const x = (t: number) => {
    let px = (t - first + step / 2) * perMs;
    for (const cut of cuts) {
      if (t <= cut.from) break;
      const part = Math.min(1, (t - cut.from) / lengthOf(cut));
      px -= part * (lengthOf(cut) * perMs - cutWidth);
    }
    return px;
  };

  const places = instants.map((t) => (t === null ? null : x(t)));
  const at: number[] = [];
  for (let i = 0; i < places.length; i++) {
    const place = places[i]!;
    if (place !== null) {
      at.push(place);
      continue;
    }
    // Rows without a time share the way between their neighbours.
    let next = i;
    while (next < places.length && places[next] === null) next++;
    const from = at[i - 1] ?? places[next]!;
    const to = places[next] ?? from;
    at.push(from + (to - from) / (next - i + 1));
  }

  const joined = instants.map((t, i) => {
    const before = i > 0 ? instants[i - 1]! : null;
    if (t === null || before === null || t - before > GAP * step) return false;
    return !closed.some((span) => span.from >= before && span.to <= t);
  });

  // Half the way to the neighbours that are drawn: the pointer never finds a row without a place.
  const hits = at.map((place): [number, number] => [place, place]);
  let left: number | null = null;
  instants.forEach((t, i) => {
    if (t === null) return;
    const middle = left === null ? 0 : (at[left]! + at[i]!) / 2;
    if (left !== null) hits[left]![1] = middle;
    hits[i] = [middle, length];
    left = i;
  });

  const marks: number[] = [];
  for (const cut of cuts) {
    const middle = x(cut.from) + cutWidth / 2;
    if (marks.length === 0 || middle - marks.at(-1)! >= MARK_GAP) marks.push(middle);
  }
  return {
    x, slot, cuts, marks,
    at: (i) => at[i] ?? 0,
    hit: (i) => hits[i] ?? [0, 0],
    placed: (i) => instants[i] !== null && instants[i] !== undefined,
    joined: (i) => joined[i] ?? false,
  };
}

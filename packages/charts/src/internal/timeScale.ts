import { parseTime } from "@handamade/psi-react";
import type { Cell, Column, TimeSpan, TypedTable, WeeklyHours } from "../types";
import { cellAt } from "./columns";
import { asFormats, namesInstant, type Formats } from "./format";
import { clockChange, clocks, DAY, dayOf, FINEST } from "./timeAxis";
import type { DevWarning } from "./useDevWarnings";
import { readWeekly, weeklySpans } from "./weekly";

/** Two instants, in milliseconds since 1970. */
export interface Span {
  from: number;
  to: number;
}

/** A time column that can be drawn at its own time (D214). Days are dates and not instants, so every one is 24 hours long (D224). */
export interface TimeRows {
  /** Each row's instant, in milliseconds since 1970; null when its time cannot be read. */
  instants: (number | null)[];
  first: number;
  last: number;
  /** The usual distance between two rows: the median, and between days without the closed ones. */
  step: number;
  grain: "day" | "hour" | "minute" | "second";
  /** The closed spans with no row inside, in order and apart. */
  closed: Span[];
  /** Whether a day is closed, before the first row too: for days only. */
  shut(day: number): boolean;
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

/** The longest stretch a timetable is worked out for, in days. A first row of the year 1, or of 1970 for a time that is missing, would make thousands of closed spans of nothing. */
const LONGEST = { days: 36_600, hours: 3_660 };

const UTC = { grain: "second", timeZone: "UTC" } as const;
const quoted = (cell: Cell) => `"${String(cell)}"`;

const isWeekly = (entry: TimeSpan | WeeklyHours): entry is WeeklyHours => {
  const clock = (end: unknown) => end === undefined || (typeof end === "string" && /^\d{1,2}:\d{2}$/.test(end));
  return "days" in entry || (clock(entry.from) && clock(entry.to));
};
const spanName = (entry: TimeSpan | WeeklyHours) =>
  isWeekly(entry) ? `the closed hours ${JSON.stringify(entry)}` : `the closed span from ${quoted(entry.from)} to ${quoted(entry.to)}`;

/** The first place in `sorted` whose value is at least `least`. */
function firstFrom(sorted: number[], least: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]! < least) low = middle + 1;
    else high = middle;
  }
  return low;
}

const median = (steps: number[]) => steps.sort((a, b) => a - b)[Math.floor((steps.length - 1) / 2)];

/** The rows' places in time, in order, or what to say when there are none. */
function readRows(instants: (number | null)[]): { known: number[]; warning?: DevWarning } {
  const known: number[] = [];
  for (const [i, t] of instants.entries()) {
    if (t === null) continue;
    if (known.length > 0 && t < known.at(-1)!) {
      return { known, warning: { once: "order", text: `Psi charts: spacing="time" needs rows in order of time, and row ${i} is earlier than the row before it. The rows are evenly spaced.` } };
    }
    known.push(t);
  }
  return { known };
}

/** Spans in order and apart: those that overlap are one, and those that touch, unless something stands where they meet. */
function mergeSpans(spans: Span[], stands: (t: number) => boolean): Span[] {
  const apart: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const previous = apart.at(-1);
    if (previous && (span.from < previous.to || (span.from === previous.to && !stands(span.from)))) previous.to = Math.max(previous.to, span.to);
    else apart.push({ ...span });
  }
  return apart;
}

/** The rows' instants and the closed spans, or null when the rows have to be evenly spaced, with what to say about it (D214). */
export function readTimes(data: TypedTable, x: string, column: Column, formats: Formats, closed: (TimeSpan | WeeklyHours)[] = []): { times: TimeRows | null; warnings: DevWarning[] } {
  const cells = data.rows.map((row) => cellAt(row, x));
  const clock = clocks(data, x, column, formats);
  if (!clock) {
    const read = column.kind === "time" ? cells.map((cell) => parseTime(cell, column, asFormats(formats))) : [];
    if (read.some(Boolean) && read.every((time) => !time || time.grain === "day")) {
      return readDays(read.map((time) => (time ? dayOf(time.wall) * DAY : null)), x, column, formats, closed);
    }
    const readable = column.kind !== "time" || read.some(Boolean);
    return {
      times: null,
      warnings: readable && cells.length > 0 ? [`Psi charts: spacing="time" needs days, or times within a day, and column "${x}" has neither. The rows are evenly spaced.`] : [],
    };
  }
  const instants = cells.map((cell) => parseTime(cell, UTC)?.wall ?? null);
  const { known, warning } = readRows(instants);
  if (warning) return { times: null, warnings: [warning] };
  const steps = known.flatMap((t, i) => (i > 0 && t > known[i - 1]! ? [t - known[i - 1]!] : []));

  const zone = { grain: "second", timeZone: column.timeZone } as const;
  // A column of clock times has no zone: its clock is its instants.
  const zoned = cells.some((cell) => namesInstant(cell));
  const toWall = (t: number) => (zoned ? (parseTime(t, zone, asFormats(formats))?.wall ?? t) : t);
  const toInstant = (wall: number) => {
    const near = wall - (toWall(wall) - wall);
    const t = wall - (toWall(near) - near);
    return toWall(t) === wall ? t : toWall(near) === wall ? near : null;
  };
  /** The first moment at which the clock has reached it. A time that comes twice in autumn is the first of the two, and one that a spring night skips is the moment of the change (D224). */
  const reached = (wall: number) => {
    const [early, late] = [wall - DAY, wall + DAY].map((t) => wall - (toWall(t) - t)) as [number, number];
    if (toWall(early) === wall) return early;
    if (toWall(late) === wall) return late;
    return clockChange(late, early, toWall(late) - late, toWall) ?? early;
  };

  const first = known[0]!;
  const last = known.at(-1)!;
  const warnings: DevWarning[] = [];
  const read = (cell: string | number) => {
    const t = parseTime(cell, UTC)?.wall ?? null;
    return t === null || namesInstant(cell) ? t : toInstant(t);
  };
  const occupied = ({ from, to }: Span) => (known[firstFrom(known, from + 1)] ?? Infinity) < to;
  const within = ({ from, to }: Span) => from >= first && to <= last;
  const spans: Span[] = [];
  for (const entry of closed) {
    const say = sayer(warnings, entry);
    if (isWeekly(entry)) {
      const hours = readWeekly(entry);
      if (!hours) {
        say(WEEKLY_HELP);
        continue;
      }
      if (last - first > LONGEST.hours * DAY) {
        say(tooLong("10"));
        continue;
      }
      const all = weeklySpans(hours, dayOf(toWall(first)), dayOf(toWall(last)))
        .map((span) => ({ from: reached(span.from), to: reached(span.to) }))
        .filter((span) => span.to > span.from && within(span));
      const free = all.filter((span) => !occupied(span));
      if (all.length > 0 && free.length === 0) say("have a row inside every time, so nothing is cut. Is the column's time zone the right one?");
      for (const span of free) spans.push(span);
      continue;
    }
    const [from, to] = [read(entry.from), read(entry.to)];
    if (from === null || to === null) {
      say(`cannot be read, and is not cut. Write its ends as the cells of "${x}".`);
    } else if (to <= from) {
      say(from === to ? EMPTY : BACKWARDS);
    } else if (occupied({ from, to })) {
      warnings.push({ once: `closed ${entry.from} ${entry.to}`, text: `Psi charts: row ${instants.findIndex((t) => t !== null && t > from && t < to)} is inside ${spanName(entry)}, so the span is drawn at its real width.` });
    } else if (within({ from, to })) {
      spans.push({ from, to });
    }
  }
  const stands = (t: number) => known[firstFrom(known, t)] === t;
  const step = median(steps) ?? FINEST[clock.grain]!;
  return { times: { instants, first, last, step, grain: clock.grain, closed: mergeSpans(spans, stands), shut: () => false, toWall, toInstant }, warnings };
}

const WEEKLY_HELP = 'cannot be read, and are not cut. Write them as { days: [6, 0] }, with 0 for Sunday, or { from: "17:00", to: "08:00" }.';

const EMPTY = "ends where it starts, and is not cut. `to` is when it opens again: the day after, for a whole day.";
const BACKWARDS = "ends before it starts, and is not cut.";
const tooLong = (years: string) => `are not cut: the rows run over more than ${years} years. Is the first row's time a real one?`;

const sayer = (warnings: DevWarning[], entry: TimeSpan | WeeklyHours) => (text: string) =>
  warnings.push({ once: `closed ${isWeekly(entry) ? JSON.stringify(entry) : `${entry.from} ${entry.to}`}`, text: `Psi charts: ${spanName(entry)} ${text}` });

/** A column of days (D224). A day is a date, so nothing here knows a zone, but for a cell that names an instant and was read on its clock already. */
function readDays(days: (number | null)[], x: string, column: Column, formats: Formats, closed: (TimeSpan | WeeklyHours)[]): { times: TimeRows | null; warnings: DevWarning[] } {
  const { known, warning } = readRows(days);
  if (warning) return { times: null, warnings: [warning] };
  const first = known[0]!;
  const last = known.at(-1)!;
  const warnings: DevWarning[] = [];
  const read = (cell: string | number) => parseTime(cell, { grain: "second", timeZone: column.timeZone }, asFormats(formats))?.wall ?? null;
  const stands = (day: number) => known[firstFrom(known, day)] === day;
  /** The days a span holds from midnight to midnight. */
  const whole = ({ from, to }: Span) => ({ from: Math.ceil(from / DAY) * DAY, to: Math.floor(to / DAY) * DAY });
  const daysOf = ({ from, to }: Span) => Array.from({ length: Math.max(0, (Math.min(to, last) - Math.max(from, first)) / DAY) }, (_, k) => Math.max(from, first) + k * DAY);

  const spans: Span[] = [];
  for (const entry of closed) {
    const say = sayer(warnings, entry);
    if (isWeekly(entry)) {
      const hours = readWeekly(entry);
      if (!hours) {
        say(WEEKLY_HELP);
        continue;
      }
      if (last - first > LONGEST.days * DAY) {
        say(tooLong("100"));
        continue;
      }
      // From a week before, so that a label knows whether a month opens with the first row.
      const all = weeklySpans(hours, dayOf(first) - 7, dayOf(last));
      const shut = all.flatMap((span) => daysOf(whole(span)));
      if (shut.length > 0 && shut.every(stands)) say("have a row on every one of their days, so nothing is left out.");
      for (const span of all) spans.push(span);
      continue;
    }
    const [from, to] = [read(entry.from), read(entry.to)];
    if (from === null || to === null) {
      say(`cannot be read, and is not cut. Write its ends as the cells of "${x}".`);
      continue;
    }
    if (to <= from) {
      say(from === to ? EMPTY : BACKWARDS);
      continue;
    }
    const row = daysOf(whole({ from, to })).find(stands);
    if (row !== undefined) {
      warnings.push({ once: `closed ${entry.from} ${entry.to}`, text: `Psi charts: row ${days.indexOf(row)} is inside ${spanName(entry)}, so that day is not left out.` });
    }
    spans.push({ from, to });
  }
  // Hours count once they add up to a day: Friday from 17:00 to Sunday 17:00 closes Saturday.
  const shutSpans = mergeSpans(spans, () => false).map(whole).filter((span) => span.to > span.from);
  const cut: Span[] = [];
  for (const span of shutSpans) {
    for (const day of daysOf(span)) {
      if (stands(day)) continue;
      const previous = cut.at(-1);
      if (previous?.to === day) previous.to += DAY;
      else cut.push({ from: day, to: day + DAY });
    }
  }
  let k = 0;
  const steps = known.flatMap((t, i) => {
    if (i === 0 || t === known[i - 1]) return [];
    let open = t - known[i - 1]!;
    while (k < cut.length && cut[k]!.to <= t) open -= cut[k]!.to - cut[k++]!.from;
    return [open];
  });
  const shut = (day: number) => !stands(day) && shutSpans.some((span) => day >= span.from && day < span.to);
  const same = (t: number) => t;
  return { times: { instants: days, first, last, step: median(steps) ?? DAY, grain: "day", closed: cut, shut, toWall: same, toInstant: same }, warnings };
}

/** The time scale a chart asked for with `spacing="time"`, once it knows how long its axis is, or null for evenly spaced rows. */
export function askedTimes(data: TypedTable, x: string, column: Column, formats: Formats, props: { spacing?: "even" | "time"; closed?: (TimeSpan | WeeklyHours)[] }): { times: TimeRows | null; warnings: DevWarning[] } {
  if (props.spacing === "time") return readTimes(data, x, column, formats, props.closed);
  const idle = props.closed !== undefined && props.closed.length > 0;
  return { times: null, warnings: idle ? ['Psi charts: `closed` leaves time out of a time axis, and does nothing without spacing="time".'] : [] };
}

export function timeScale(times: TimeRows, length: number): TimeScale {
  const { instants, first, last, step, closed } = times;
  const lengthOf = (span: Span) => span.to - span.from;
  // Between days a cut keeps nothing: Friday and Monday are neighbours (D224).
  const days = times.grain === "day";
  const kept = days ? 0 : step;
  // A cut is one step and its own px wide. Leaving out one that is not worth it makes every other step narrower, so ask again.
  let cuts = closed;
  let own = 0;
  let perMs = 0;
  for (;;) {
    own = cuts.length > 0 && !days ? Math.min(CUT, length / 3 / cuts.length) : 0;
    const open = last - first + step - cuts.reduce((sum, cut) => sum + lengthOf(cut) - kept, 0);
    perMs = (length - own * cuts.length) / open;
    const worth = cuts.filter((cut) => (lengthOf(cut) - kept) * perMs > own);
    if (worth.length === cuts.length) break;
    cuts = worth;
  }
  const slot = step * perMs;
  const cutWidth = kept * perMs + own;
  /** What all the cuts before each one take away. */
  const starts = cuts.map((cut) => cut.from);
  let sum = 0;
  const gone = cuts.map((cut) => (sum += lengthOf(cut) * perMs - cutWidth) - (lengthOf(cut) * perMs - cutWidth));
  const x = (t: number) => {
    const px = (t - first + step / 2) * perMs;
    const k = firstFrom(starts, t) - 1;
    if (k < 0) return px;
    const long = lengthOf(cuts[k]!);
    return px - gone[k]! - Math.min(1, (t - starts[k]!) / long) * (long * perMs - cutWidth);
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

  let c = 0;
  const joined = instants.map((t, i) => {
    const before = i > 0 ? instants[i - 1]! : null;
    // The closed spans before this row, and whether they were all days that are left out: those are no gap.
    let out = 0;
    while (t !== null && c < closed.length && closed[c]!.to <= t) out += lengthOf(closed[c++]!);
    if (t === null || before === null || t - before - (days ? out : 0) > GAP * step) return false;
    return days || out === 0;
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
  for (const cut of days ? [] : cuts) {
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

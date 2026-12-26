import { parseTime } from "@handamade/psi-react";
import type { Column, TypedTable } from "../types";
import { cellAt } from "./columns";
import { asFormats, dateText, formatAxisLabel, isSubDay, shortDate, type Formats, type SubDay } from "./format";
import { labelEvery } from "./geometry";
import { textWidth } from "./textWidth";
import type { TimeRows, TimeScale } from "./timeScale";

export interface AxisLabel {
  i: number;
  text: string;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** Steps that land on round times, within a day. */
const STEPS = [
  ...[1, 2, 5, 10, 15, 30].map((n) => n * SECOND),
  ...[1, 2, 5, 10, 15, 30].map((n) => n * MINUTE),
  ...[1, 2, 3, 6, 12].map((n) => n * HOUR),
];
export const FINEST: Record<SubDay, number> = { hour: HOUR, minute: MINUTE, second: SECOND };
const MIN_GAP = 48;
const SPACE = 16;

export const dayOf = (wall: number) => Math.floor(wall / DAY);
const inDay = (wall: number) => wall - dayOf(wall) * DAY;

/** Each row's clock when the column holds times within a day; otherwise null. */
export function clocks(data: TypedTable, x: string, column: Column, formats: Formats): { walls: (number | null)[]; grain: SubDay } | null {
  if (column.kind !== "time") return null;
  let grain = null as SubDay | null;
  const walls = data.rows.map((row) => {
    const time = parseTime(cellAt(row, x), column, asFormats(formats));
    if (time && isSubDay(time.grain) && grain !== "second") grain = time.grain;
    return time ? time.wall : null;
  });
  return grain ? { walls, grain } : null;
}

interface Clock {
  twelve: boolean;
  /** The most room a time takes, without seconds and with them. */
  widths: [number, number];
}
const clocksOf = new Map<string | undefined, Clock>();

function clockOf(formats: Formats): Clock {
  const { locale } = asFormats(formats);
  let clock = clocksOf.get(locale);
  if (!clock) {
    const cycle = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    const twelve = cycle === "h11" || cycle === "h12";
    const width = (seconds: boolean) => Math.max(...[0, 10, 12, 22].map((h) => textWidth(writeClock(h * HOUR, twelve, seconds, locale))));
    clock = { twelve, widths: [width(false), width(true)] };
    if (clocksOf.size >= 100) clocksOf.clear();
    clocksOf.set(locale, clock);
  }
  return clock;
}

function writeClock(wall: number, twelve: boolean, seconds: boolean, locale: string | undefined): string {
  const hour: Intl.DateTimeFormatOptions = twelve ? { hour: "numeric" } : { hour: "2-digit", hourCycle: "h23" };
  return dateText(wall, { ...hour, minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) }, locale);
}

/** "14:30", or "14:30:05", as the locale's clock writes it. */
function clockText(wall: number, seconds: boolean, formats: Formats): string {
  return writeClock(wall, clockOf(formats).twelve, seconds, asFormats(formats).locale);
}

/** The first row of each day that gets a date. Where two dates have no room side by side, a day with few rows gives way to its
 * neighbour: a chart that starts at 23:00 is a chart of the next day. */
function dayStarts(walls: (number | null)[], clash: (a: number, b: number) => boolean): number[] {
  const days: { i: number; rows: number }[] = [];
  let last: number | null = null;
  walls.forEach((wall, i) => {
    if (wall === null) return;
    if (dayOf(wall) !== last) days.push({ i, rows: 0 });
    days.at(-1)!.rows++;
    last = dayOf(wall);
  });
  if (days.length < 2) return [];
  const short = (day: { i: number; rows: number }, k: number) => {
    const [before, after] = [days[k - 1], days[k + 1]];
    if (k === 0) return clash(day.i, after!.i) && day.rows < after!.rows;
    return (clash(before!.i, day.i) && day.rows * 2 < before!.rows) || (after !== undefined && clash(day.i, after.i) && day.rows * 2 < after.rows);
  };
  return days.filter((day, k) => !short(day, k)).map((day) => day.i);
}

/** The labels under a horizontal category axis: which rows get one, and what it says.
 *
 * Days and longer: every nth row, as before. Times within a day (D187): the smallest step of round times whose labels fit, with
 * the date where the day changes, and first when the chart covers more than one day. Rows are evenly spaced, so a label marks the
 * first row at or after its round time and says that row's own time. */
export function axisLabels(data: TypedTable, x: string, column: Column, formats: Formats, place: { at(i: number): number; length: number; right: number }): AxisLabel[] {
  const { length } = place;
  const times = clocks(data, x, column, formats);
  if (!times) {
    const every = labelEvery(data.rows.length, length);
    return data.rows.flatMap((row, i) => (i % every === 0 ? [{ i, text: formatAxisLabel(cellAt(row, x), column, formats) }] : []));
  }
  return pickLabels(times.walls, times.grain, formats, place);
}

interface Place {
  at(i: number): number;
  length: number;
  right: number;
  /** Whether it is the first after a stretch that is cut out: a time just before the cut gives way to it. */
  opens?(i: number): boolean;
}

/** Labels for the clock readings `walls`, each at its place, by D187's rules: `i` is an index into `walls`. */
function pickLabels(walls: (number | null)[], grain: SubDay, formats: Formats, { at, length, right, opens }: Place): AxisLabel[] {
  // Every time counts as wide as the widest, so only the labels that are drawn are written.
  const clockWidths = clockOf(formats).widths;
  const written = new Map<number, { text: string; width: number }>();
  const dateOf = (i: number) => {
    let date = written.get(i);
    if (!date) {
      const text = shortDate(walls[i]!, "day", formats);
      written.set(i, (date = { text, width: textWidth(text) }));
    }
    return date;
  };
  const clashes = (a: number, aWidth: number, b: number, bWidth: number) => at(b) - at(a) < Math.max(MIN_GAP, (aWidth + bWidth) / 2 + SPACE);
  const datesClash = (a: number, b: number) => clashes(a, dateOf(a).width, b, dateOf(b).width);
  const starts = dayStarts(walls, datesClash);
  const isDate = new Set(starts);
  const fits = (i: number, width: number) => at(i) + width / 2 <= length + right;
  const dates = starts.filter((i) => fits(i, dateOf(i).width));
  const crowded = dates.some((i, k) => k > 0 && datesClash(dates[k - 1]!, i));

  const cutBetween = (a: number, b: number | undefined) => {
    for (let i = a + 1; b !== undefined && i <= b; i++) if (opens?.(i)) return true;
    return false;
  };

  for (const step of crowded ? [] : STEPS) {
    if (step < FINEST[grain]) continue;
    const marked: number[] = [];
    let previous: number | null = null;
    walls.forEach((wall, i) => {
      if (wall === null) return;
      const bucket = Math.floor(wall / step);
      // The first row starts a bucket only when it is on the round time itself.
      if (isDate.has(i) || (previous === null ? inDay(wall) % step === 0 : bucket !== previous)) marked.push(i);
      previous = bucket;
    });
    const seconds = step < MINUTE && marked.some((i) => walls[i]! % MINUTE >= SECOND);
    const width = (i: number) => (isDate.has(i) ? dateOf(i).width : clockWidths[seconds ? 1 : 0]);
    const clash = (a: number, b: number) => clashes(a, width(a), b, width(b));
    const labels = marked.filter((i) => fits(i, width(i)));
    // Beside a date a time gives way; two times that clash need a longer step.
    const free = (i: number) => isDate.has(i) || !dates.some((d) => (d < i ? clash(d, i) : clash(i, d)));
    // The last day has no date after it, so a time that never fits on the days before would stand there alone.
    const [firstDay = 0, lastDay = 0] = [starts[0], starts.at(-1)];
    const hourOf = (i: number) => Math.floor(inDay(walls[i]!) / step);
    const before = labels.filter((i) => i > firstDay && i < lastDay && !isDate.has(i));
    const dropped = new Set(before.map(hourOf));
    before.filter(free).forEach((i) => dropped.delete(hourOf(i)));
    const beside = labels.filter((i) => free(i) && (i <= lastDay || !dropped.has(hourOf(i))));
    const kept = opens ? beside.filter((i, k) => isDate.has(i) || !cutBetween(i, beside[k + 1]) || !clash(i, beside[k + 1]!)) : beside;
    if (kept.length > 0 && kept.every((i, k) => k === 0 || !clash(kept[k - 1]!, i))) {
      return kept.map((i) => ({ i, text: isDate.has(i) ? dateOf(i).text : clockText(walls[i]!, seconds, formats) }));
    }
  }
  for (let every = 1; every <= dates.length; every++) {
    const some = dates.filter((_, k) => k % every === 0);
    if (some.every((i, k) => k === 0 || !datesClash(some[k - 1]!, i))) return some.map((i) => ({ i, text: dateOf(i).text }));
  }
  const first = walls.findIndex((wall) => wall !== null);
  return first < 0 ? [] : [{ i: first, text: clockText(walls[first]!, false, formats) }];
}

/** The labels under a time axis (D214): round times at their own place, wherever the rows are, and the date at midnight, or where the day opens when its midnight is cut out. A cut has none. */
export function timeLabels(times: TimeRows, scale: TimeScale, formats: Formats, { length, right }: { length: number; right: number }): { x: number; text: string }[] {
  const { first, last, step, grain, toWall } = times;
  const perMs = scale.slot / step;
  if (!(perMs > 0)) return [];
  if (grain === "day") return dayLabels(times, scale, formats, { length, right });
  // The finest step with room for its labels, then the longest one that divides it and every step after it: pickLabels may need any of those.
  const base = STEPS.find((s) => s >= FINEST[grain] && s * perMs >= MIN_GAP) ?? STEPS.at(-1)!;
  let unit = Math.max(...STEPS.filter((s) => s <= base && STEPS.every((other) => other < base || other % s === 0)));
  // Years on a phone: a date every few days is enough to pick from.
  if (DAY * perMs < 4) unit = DAY * Math.ceil(4 / (DAY * perMs));
  const points: { t: number; wall: number; opens: boolean }[] = [];
  const add = (t: number, wall: number, opens = false) => points.push({ t, wall, opens });
  /** Where a day begins at a time that is not round: after a cut, or after a clock change that skips midnight. */
  const addDay = (t: number, opens: boolean) => {
    const before = points.at(-1);
    const wall = toWall(t);
    if (!before || dayOf(before.wall) !== dayOf(wall)) add(t, wall, opens);
  };
  const starts = [first, ...scale.cuts.map((cut) => cut.to)];
  const ends = [...scale.cuts.map((cut) => cut.from), last];
  starts.forEach((start, k) => {
    const end = ends[k]!;
    let opens = k > 0;
    addDay(start, opens);
    // From one round time to the next. A clock change on the way is stopped at, since round times are others after it.
    for (let t = start; t <= end; ) {
      const ahead = toWall(t) - t;
      const round = Math.ceil((t + ahead) / unit) * unit - ahead;
      const change = clockChange(t, Math.min(round, end), ahead, toWall);
      if (change !== null) {
        t = change;
        addDay(t, false);
        continue;
      }
      if (round > end) break;
      // A round time at the very start of a cut stands beside the one that opens after it, and gives way to it.
      if (round !== points.at(-1)?.t && (round < end || end === last)) add(round, round + ahead, opens);
      opens = false;
      t = round + 1;
    }
  });
  const place = { length, right, at: (i: number) => scale.x(points[i]!.t), opens: (i: number) => points[i]!.opens };
  return pickLabels(points.map((p) => p.wall), grain, formats, place).map(({ i, text }) => ({ x: place.at(i), text }));
}

/** Where a stretch of the calendar begins: the `nth` one, in days since 1970, and what a day in it is called on the axis. */
interface CalendarStep {
  days: number;
  nth(day: number): number;
  start(n: number): number;
  grain: "day" | "month" | "year";
}
const monthOf = (day: number) => {
  const date = new Date(day * DAY);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
};
/** Weeks begin on Monday, the fourth day before the first of January 1970 and the one trading days start from. */
const daysStep = (n: number): CalendarStep => ({ days: n, nth: (day) => Math.floor((day + 3) / n), start: (k) => k * n - 3, grain: "day" });
const monthsStep = (n: number): CalendarStep => ({
  days: 30.4 * n, nth: (day) => Math.floor(monthOf(day) / n), start: (k) => new Date(0).setUTCFullYear(Math.floor((k * n) / 12), (k * n) % 12, 1) / DAY, grain: n < 12 ? "month" : "year",
});
const CALENDAR: CalendarStep[] = [...[1, 7, 14].map(daysStep), ...[1, 2, 3, 6, 12, 24, 60, 120, 240, 600].map(monthsStep)];

/** The labels under an axis of days (D224): the finest step of the calendar whose labels fit. Days and weeks say their date, months their name, and January the year. Each stands at the first open day of its stretch, and says that day. */
function dayLabels(times: TimeRows, scale: TimeScale, formats: Formats, { length, right }: { length: number; right: number }): { x: number; text: string }[] {
  const { first, last, step, instants, shut } = times;
  const perDay = (scale.slot / step) * DAY;
  const label = (day: number, grain: CalendarStep["grain"]) => {
    const text = shortDate(day * DAY, grain === "month" && monthOf(day) % 12 === 0 ? "year" : grain, formats);
    return { x: scale.x(day * DAY), text, width: textWidth(text) };
  };
  type Label = ReturnType<typeof label>;
  const fits = (l: Label) => l.x + l.width / 2 <= length + right;
  const clash = (a: Label, b: Label) => b.x - a.x < Math.max(MIN_GAP, (a.width + b.width) / 2 + SPACE);
  for (const unit of CALENDAR) {
    if (unit.days * perDay < MIN_GAP) continue;
    const labels: Label[] = [];
    for (let n = unit.nth(first / DAY); unit.start(n) * DAY <= last; n++) {
      const end = unit.start(n + 1);
      let day = unit.start(n);
      while (day < end && shut(day * DAY)) day++;
      if (day < end && day * DAY >= first && day * DAY <= last) labels.push(label(day, unit.grain));
    }
    const shown = labels.filter(fits);
    if (shown.length > 1 && shown.every((l, k) => k === 0 || !clash(shown[k - 1]!, l))) return shown.map(({ x, text }) => ({ x, text }));
  }
  // Too short a chart for two of any: as many rows as fit, from the first.
  const some: Label[] = [];
  for (const t of instants) {
    if (t === null) continue;
    const next = label(t / DAY, "day");
    if (fits(next) && (some.length === 0 || !clash(some.at(-1)!, next))) some.push(next);
  }
  return some.map(({ x, text }) => ({ x, text }));
}

/** The first instant after `from` and up to `to` at which the clock is no longer `ahead` of UTC, or null. */
export function clockChange(from: number, to: number, ahead: number, toWall: (instant: number) => number): number | null {
  if (toWall(to) - to === ahead) return null;
  let [low, high] = [from, to];
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (toWall(middle) - middle === ahead) low = middle;
    else high = middle;
  }
  return high;
}

/** Labels for a chart that has room for every row (horizontal bars). Within a day the date is written once, on its first row. */
export function rowLabels(data: TypedTable, x: string, column: Column, formats: Formats): AxisLabel[] {
  const times = clocks(data, x, column, formats);
  let last: number | null = null;
  return data.rows.map((row, i) => {
    const wall = times?.walls[i] ?? null;
    if (!times || wall === null) return { i, text: formatAxisLabel(cellAt(row, x), column, formats) };
    const newDay = dayOf(wall) !== last;
    last = dayOf(wall);
    const time = clockText(wall, times.grain === "second", formats);
    return { i, text: newDay ? `${shortDate(wall, "day", formats)}, ${time}` : time };
  });
}

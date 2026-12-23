import { parseTime, type TimeGrain } from "@handamade/psi-react";
import type { Column, TypedTable } from "../types";
import { cellAt } from "./columns";
import { asFormats, dateText, formatAxisLabel, isSubDay, shortDate, type Formats } from "./format";
import { labelEvery } from "./geometry";
import { textWidth } from "./textWidth";

export interface AxisLabel {
  i: number;
  text: string;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Steps that land on round times, within a day. */
const STEPS = [
  ...[1, 2, 5, 10, 15, 30].map((n) => n * SECOND),
  ...[1, 2, 5, 10, 15, 30].map((n) => n * MINUTE),
  ...[1, 2, 3, 6, 12].map((n) => n * HOUR),
];
const FINEST: Partial<Record<TimeGrain, number>> = { hour: HOUR, minute: MINUTE, second: SECOND };
const MIN_GAP = 48;
const SPACE = 16;

const dayOf = (wall: number) => Math.floor(wall / DAY);
const inDay = (wall: number) => wall - dayOf(wall) * DAY;

/** Each row's clock when the column holds times within a day; otherwise null. */
function clocks(data: TypedTable, x: string, column: Column, formats: Formats): { walls: (number | null)[]; grain: TimeGrain } | null {
  if (column.kind !== "time") return null;
  let grain: TimeGrain | null = null;
  const walls = data.rows.map((row) => {
    const time = parseTime(cellAt(row, x), column, asFormats(formats));
    if (time && isSubDay(time.grain) && grain !== "second") grain = time.grain;
    return time ? time.wall : null;
  });
  return grain ? { walls, grain } : null;
}

const twelveHour = new Map<string | undefined, boolean>();

/** "14:30", or "14:30:05", as the locale's clock writes it. */
function clockText(wall: number, seconds: boolean, formats: Formats): string {
  const { locale } = asFormats(formats);
  let twelve = twelveHour.get(locale);
  if (twelve === undefined) {
    const cycle = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    twelve = cycle === "h11" || cycle === "h12";
    if (twelveHour.size >= 100) twelveHour.clear();
    twelveHour.set(locale, twelve);
  }
  const hour: Intl.DateTimeFormatOptions = twelve ? { hour: "numeric" } : { hour: "2-digit", hourCycle: "h23" };
  return dateText(wall, { ...hour, minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) }, locale);
}

/** The labels under a horizontal category axis: which rows get one, and what it says.
 *
 * Days and longer: every nth row, as before. Times within a day (D187): the smallest step of round times whose labels fit, with
 * the date where the day changes, and first when the chart covers more than one day. Rows are evenly spaced, so a label marks the
 * first row at or after its round time and says that row's own time. */
export function axisLabels(data: TypedTable, x: string, column: Column, formats: Formats, place: { at(i: number): number; length: number; right: number }): AxisLabel[] {
  const { at, length, right } = place;
  const times = clocks(data, x, column, formats);
  if (!times) {
    const every = labelEvery(data.rows.length, length);
    return data.rows.flatMap((row, i) => (i % every === 0 ? [{ i, text: formatAxisLabel(cellAt(row, x), column, formats) }] : []));
  }
  const { walls, grain } = times;
  const firstOfDay = new Set<number>();
  let last: number | null = null;
  walls.forEach((wall, i) => {
    if (wall === null) return;
    if (dayOf(wall) !== last) firstOfDay.add(i);
    last = dayOf(wall);
  });
  const days = [...firstOfDay];
  const severalDays = days.length > 1;
  const isDate = (i: number) => severalDays && firstOfDay.has(i);
  const fits = (i: number, text: string) => at(i) + textWidth(text) / 2 <= length + right;
  const clash = (a: AxisLabel, b: AxisLabel) => at(b.i) - at(a.i) < Math.max(MIN_GAP, (textWidth(a.text) + textWidth(b.text)) / 2 + SPACE);
  const dates = !severalDays ? [] : days.map((i) => ({ i, text: shortDate(walls[i]!, "day", formats) })).filter((l) => fits(l.i, l.text));

  for (const step of STEPS) {
    if (step < FINEST[grain]!) continue;
    if (dates.some((label, k) => k > 0 && clash(dates[k - 1]!, label))) break;
    const marked: number[] = [];
    let previous: number | null = null;
    walls.forEach((wall, i) => {
      if (wall === null) return;
      const bucket = Math.floor(wall / step);
      // The first row starts a bucket only when it is on the round time itself.
      if (isDate(i) || (previous === null ? inDay(wall) % step === 0 : bucket !== previous)) marked.push(i);
      previous = bucket;
    });
    const seconds = step < MINUTE && marked.some((i) => walls[i]! % MINUTE >= SECOND);
    const labels = marked
      .map((i) => ({ i, text: isDate(i) ? shortDate(walls[i]!, "day", formats) : clockText(walls[i]!, seconds, formats) }))
      .filter((l) => fits(l.i, l.text));
    // Beside a date a time gives way; two times that clash need a longer step.
    const free = (l: AxisLabel) => isDate(l.i) || !dates.some((d) => (d.i < l.i ? clash(d, l) : clash(l, d)));
    // The last day has no date after it, so a time that never fits on the days before would stand there alone.
    const lastDay = days.at(-1)!;
    const hourOf = (l: AxisLabel) => Math.floor(inDay(walls[l.i]!) / step);
    const before = labels.filter((l) => l.i < lastDay && !isDate(l.i));
    const dropped = new Set(before.map(hourOf));
    before.filter(free).forEach((l) => dropped.delete(hourOf(l)));
    const kept = labels.filter((l) => free(l) && (l.i <= lastDay || !dropped.has(hourOf(l))));
    if (kept.length > 0 && kept.every((l, k) => k === 0 || !clash(kept[k - 1]!, l))) return kept;
  }
  if (severalDays) {
    for (let every = 1; every <= dates.length; every++) {
      const some = dates.filter((_, k) => k % every === 0);
      if (some.every((l, k) => k === 0 || !clash(some[k - 1]!, l))) return some;
    }
  }
  const first = walls.findIndex((wall) => wall !== null);
  return first < 0 ? [] : [{ i: first, text: clockText(walls[first]!, false, formats) }];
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

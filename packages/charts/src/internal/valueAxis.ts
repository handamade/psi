import { formatValue, type ValueFormat } from "@handamade/psi-react";
import type { Column } from "../types";
import { asFormats, currencyOf, type Formats } from "./format";
import { textWidth } from "./textWidth";

/** Cells per unit shown: 100 for EUR, 1 for JPY and for every other kind. */
export function unitOf(column: Column): number {
  if (column.kind !== "money") return 1;
  return 10 ** (new Intl.NumberFormat("en", { style: "currency", currency: currencyOf(column) }).resolvedOptions().maximumFractionDigits ?? 2);
}

/** The column's own places and notation, or the app's for its kind, as formatValue picks them. */
function written(column: Column, formats: Formats): { most: number; notation: string } {
  const kind = column.kind as "money" | "count" | "rate" | "percent";
  const given = asFormats(formats)[kind];
  const notation = column.notation ?? given?.notation ?? "standard";
  const decimals = column.decimals ?? (notation === (given?.notation ?? "standard") ? given?.decimals : undefined);
  const own = kind === "money" ? Math.round(Math.log10(unitOf(column))) : kind === "rate" ? 4 : kind === "percent" ? 1 : 0;
  // Shortened, the places are the short number's; the axis still steps by the whole one.
  const most = decimals === undefined || notation !== "standard" ? own : typeof decimals === "number" ? decimals : decimals[1];
  return { most, notation };
}

/** The smallest step an axis may show, in cell units. From zero, money and counts step by whole units; fitted to its data, an axis goes as fine as its cells are written. */
function quantum(column: Column, formats: Formats, fitted: boolean): number {
  const unit = unitOf(column);
  if (!fitted && column.kind === "money") return unit;
  return unit / 10 ** written(column, formats).most;
}

/** Whole but for what a double loses. A number near zero is zero only when it is as small as that: 0.0000002 is a rate. */
const isWhole = (n: number) => Math.abs(n - Math.round(n)) < (Math.round(n) === 0 ? 1e-12 : Math.max(1e-9, Math.abs(n) * 1e-12));

/** A fitted axis of counts goes as fine as they are written, three places, when they are not whole: an average of 4.21 to 4.78. */
export function fittedColumn(values: number[], column: Column, formats?: Formats): Column {
  const set = column.decimals ?? asFormats(formats).count?.decimals;
  return column.kind === "count" && set === undefined && !values.every(Number.isInteger) ? { ...column, decimals: [0, 3] } : column;
}

/** The value axis' domain.
 *
 * From zero (a bar's length is its value): a flat one gets one currency unit (or 1) of height so it still has a scale. Money and
 * count ticks land on whole units, so a side that holds values reaches at least one: otherwise the nearest whole tick would fall
 * outside the plot.
 *
 * Fitted (D187): from the lowest to the highest value. A flat line gets the same room above and below. */
export function valueDomain(values: number[], column: Column, formats?: Formats, fitted = false): [number, number] {
  const unit = unitOf(column);
  let lo = values.reduce((a, b) => Math.min(a, b), fitted ? Infinity : 0);
  let hi = values.reduce((a, b) => Math.max(a, b), fitted ? -Infinity : 0);
  if (fitted) {
    if (lo > hi) return [0, unit];
    const least = Math.max(2 * quantum(column, formats, true), hi === lo ? Math.abs(hi) * 0.002 || 2 * unit : 0);
    if (hi - lo < least) {
      const middle = (hi + lo) / 2;
      return [middle - least / 2, middle + least / 2];
    }
    return [lo, hi];
  }
  if (hi === lo) return [lo, lo + unit];
  if (column.kind === "money" || column.kind === "count") {
    if (lo < 0) lo = Math.min(lo, -unit);
    if (hi > 0) hi = Math.max(hi, unit);
  }
  return [lo, hi];
}

/** Ticks no two of which read the same. Fewer than two whole ones: the domain's ends, or for a percent or a rate every tick, with the places it takes to tell them apart. */
export function axisTicks(domain: [number, number], ticks: number[], column: Column, formats?: Formats, fitted = false): number[] {
  const step = quantum(column, formats, fitted);
  const whole = ticks.filter((t) => isWhole(t / step));
  if (whole.length >= 2) return whole;
  if (column.kind === "percent" || column.kind === "rate") return ticks;
  return [...new Set([Math.round(domain[0] / step) * step, Math.round(domain[1] / step) * step])].filter((t) => t >= domain[0] - 1e-9 && t <= domain[1] + 1e-9);
}

/** One style for the whole axis (D166): whole units, shortened once it reaches 10,000. Never signed. A tick is never rounded: an axis whose shortened labels would lose a digit is written in full. */
export function tickLabels(ticks: number[], domain: [number, number], column: Column, formats?: Formats): (value: number) => string {
  const { kind, currency } = column;
  const unit = unitOf(column);
  const text = (value: number, more: Partial<ValueFormat>) => formatValue(value, { kind, currency, notation: "standard", ...more }, formats);
  if (kind !== "money" && kind !== "count" && kind !== "percent" && kind !== "rate") return (value) => text(value, {});

  const { most, notation } = written(column, formats);
  let needed = 0;
  while (needed < 12 && !ticks.every((t) => isWhole((t / unit) * 10 ** needed))) needed++;
  if (kind === "rate") return (value) => text(value, { decimals: needed });
  if (kind === "percent") return (value) => text(value, { decimals: [0, needed] });

  const reach = Math.max(...domain.map(Math.abs)) / unit;
  const short = notation === "short";
  if (reach >= (short ? 1000 : 10000)) {
    const style = short ? ("short" as const) : ("compact" as const);
    const places = short ? 2 : 1;
    const apart = new Set(ticks.map((t) => text(t, { notation: style, decimals: [0, places] }))).size === ticks.length;
    const exact = apart && ticks.every((t) => text(t, { notation: style, decimals: [0, places] }) === text(t, { notation: style, decimals: [0, 8] }));
    if (exact) return (value) => text(value, { notation: style, decimals: [0, places] });
  }
  // Money is written whole or to its cents, never "€1.5".
  const decimals = needed === 0 ? 0 : kind === "money" ? Math.max(needed, most) : ([0, needed] as const);
  return (value) => text(value, { decimals });
}

export interface ValueAxis {
  ticks: number[];
  label(value: number): string;
  /** The room its labels take beside the plot, the gap to it included. */
  room: number;
}

export function valueAxis(scale: { domain(): number[]; ticks(count: number): number[] }, column: Column, formats?: Formats, fitted = false, gap = 8): ValueAxis {
  const domain = scale.domain() as [number, number];
  // From zero, about four. A fitted range need not start on a round number, so four can come out as two.
  let ticks = axisTicks(domain, scale.ticks(4), column, formats, fitted);
  for (let count = 5; fitted && ticks.length < 3 && count <= 6; count++) ticks = axisTicks(domain, scale.ticks(count), column, formats, fitted);
  const label = tickLabels(ticks, domain, column, formats);
  return { ticks, label, room: Math.max(0, ...ticks.map((t) => Math.ceil(textWidth(label(t))))) + gap };
}

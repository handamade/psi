import { dateFormatter, numberFormatter } from "./formatters.js";
import { parseTime } from "./parseTime.js";
import type { PsiFormats, TimeGrain, ValueFormat } from "./types.js";

export type { NumberNotation, PsiFormats, TimeGrain, ValueFormat, ValueKind } from "./types.js";

const MISSING = "—";
const UNREADABLE = "–";
const MINUS = "\u2212";
const NUMBER = /^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*$/i;

/** `n` with its decimal point moved, through its digits: 1.005 × 100 is 100.49999999999999 in floats. */
function shift(n: number, places: number): number {
  const [digits, exponent = "0"] = String(n).split("e");
  return Number(`${digits}e${Number(exponent) + places}`);
}

/** A magnitude to `places` decimals, half up. */
const round = (n: number, places: number) => shift(Math.round(shift(n, places)), -places);

function currencyDigits(currency: string): number {
  return numberFormatter("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

type Places = readonly [number, number];
const both = (decimals: number | Places): Places => (typeof decimals === "number" ? [decimals, decimals] : decimals);

const UNITS = [
  { places: 0 },
  { places: 3, name: "thousand", text: "k", decimals: 0 },
  { places: 6, name: "million", text: "m", decimals: 2 },
  { places: 9, name: "billion", text: "bn", decimals: 2 },
] as const;

/** The largest unit it reaches once rounded there: 999,999 is 1.00m, not 1000k. */
function shorten(size: number, set: Places | undefined, plain: Places) {
  const placesOf = (i: number) => set ?? (i === 0 ? plain : both((UNITS[i] as { decimals: number }).decimals));
  let i = UNITS.length - 1;
  while (i > 0 && size < 10 ** UNITS[i]!.places) i--;
  while (i < UNITS.length - 1 && round(shift(size, -UNITS[i]!.places), placesOf(i)[1]) >= 10 ** (UNITS[i + 1]!.places - UNITS[i]!.places)) i++;
  return { unit: UNITS[i]!, places: placesOf(i) };
}

/** A piece of a written number: Intl's, or the "unit" of `notation="short"`. */
export interface NumberPart {
  type: Intl.NumberFormatPart["type"] | "unit";
  value: string;
}

/** What Intl is asked to write, and what goes after its last digit. */
function prepared(value: number, format: ValueFormat, formats: PsiFormats): { formatter: Intl.NumberFormat; written: number; unit: string } {
  const kind = format.kind as "money" | "count" | "rate" | "percent";
  const given = formats[kind];
  const notation = format.notation ?? given?.notation ?? "standard";
  // The app's places go with the app's notation: whole euros in a table do not make €1bn of 1.2.
  const shared = notation === (given?.notation ?? "standard") ? given?.decimals : undefined;
  const chosen = format.decimals ?? shared;
  const set = chosen === undefined ? undefined : both(chosen);

  let own: Places;
  let n = value;
  const options: Intl.NumberFormatOptions = {};
  if (kind === "money") {
    if (!format.currency) throw new Error("Psi formatValue: money needs a currency");
    const digits = currencyDigits(format.currency);
    own = [digits, digits];
    n = shift(value, -digits);
    options.style = "currency";
    options.currency = format.currency;
  } else {
    own = kind === "count" ? [0, 3] : kind === "rate" ? [4, 4] : [1, 1];
    if (kind === "percent") options.style = "percent";
  }

  let places = set ?? own;
  let suffix = "";
  if (notation === "compact") {
    options.notation = "compact";
    // Each locale starts to shorten at its own size (German at a million). An amount it leaves whole keeps its own places: "€12.34", never "€12.3".
    const written = kind === "percent" ? shift(n, -2) : n;
    const shortened = () => numberFormatter(formats.locale, { ...options, maximumFractionDigits: 1 }).formatToParts(written).some((p) => p.type === "compact");
    places = set ?? (shortened() ? [0, 1] : own);
  } else if (notation === "short") {
    const short = shorten(Math.abs(n), set, own);
    places = short.places;
    if (short.unit.places > 0) {
      const { name, text } = short.unit as Extract<(typeof UNITS)[number], { name: string }>;
      suffix = formats.shortUnits?.[name] ?? text;
      n = shift(n, -short.unit.places);
    }
  }
  options.minimumFractionDigits = places[0];
  options.maximumFractionDigits = places[1];
  if (format.signed) options.signDisplay = "exceptZero";

  // A small negative is zero, not "-0.0%".
  if (round(Math.abs(n), places[1]) === 0) n = 0;
  const formatter = numberFormatter(formats.locale, options);
  return { formatter, written: kind === "percent" ? shift(n, -2) : n, unit: suffix };
}

function partsOf({ formatter, written, unit }: ReturnType<typeof prepared>): NumberPart[] {
  // Some locales keep a direction mark beside the minus; only the hyphen goes.
  const parts: NumberPart[] = formatter
    .formatToParts(written)
    .map(({ type, value }) => ({ type, value: type === "minusSign" ? value.replace("-", MINUS) : value }));
  const last = parts.map((part) => part.type === "integer" || part.type === "fraction").lastIndexOf(true);
  if (unit) parts.splice(last + 1, 0, { type: "unit", value: unit });
  return parts;
}

function formatNumber(value: number, format: ValueFormat, formats: PsiFormats): string {
  const all = prepared(value, format, formats);
  if (all.written >= 0 && !all.unit) return all.formatter.format(all.written);
  return partsOf(all).map((part) => part.value).join("");
}

/** A value as a number, or null for what cannot be read as one. */
export function numberOf(value: string | number | null | undefined): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && NUMBER.test(value) ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** The pieces of `formatValue`'s text for a number, or null where it has none (D233). Internal. */
export function numberParts(value: string | number | null | undefined, format: ValueFormat, formats: PsiFormats): NumberPart[] | null {
  const n = numberOf(value);
  return n === null || format.kind === "label" || format.kind === "time" ? null : partsOf(prepared(n, format, formats));
}

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

function timeOptions(grain: TimeGrain, locale: string | undefined): Intl.DateTimeFormatOptions {
  if (grain === "year") return { year: "numeric" };
  if (grain === "month") return { month: "short", year: "numeric" };
  if (grain === "day" || grain === "week") return DAY;
  // "09:05", but "9:05 AM". And midnight is 00:00, where some 24-hour locales would say 24:00.
  const cycle = dateFormatter(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  const clock: Intl.DateTimeFormatOptions = cycle === "h11" || cycle === "h12" ? { hour: "numeric" } : { hour: "2-digit", hourCycle: "h23" };
  return { ...DAY, ...clock, minute: "2-digit", ...(grain === "second" ? { second: "2-digit" } : {}) };
}

/** "GMT", "BST" or "GMT+9": what the reader's language calls the zone at that
 * moment (D224). Null for a date, and for a clock's reading that names no moment. */
function zoneName(value: string | number, format: ValueFormat, { locale, timeZone }: PsiFormats, grain: TimeGrain): string | null {
  if (grain !== "hour" && grain !== "minute" && grain !== "second") return null;
  const under = (zone: string) => parseTime(value, { grain: "second", timeZone: zone })?.wall;
  const instant = under("UTC");
  // The zone moves a moment, and leaves a clock's reading as it is.
  if (instant === undefined || instant === under("Etc/GMT-1")) return null;
  const zone = format.timeZone ?? timeZone ?? "UTC";
  const parts = dateFormatter(locale, { hour: "numeric", timeZone: zone, timeZoneName: "short" }).formatToParts(instant);
  return parts.find((part) => part.type === "timeZoneName")?.value.replace("-", MINUS) ?? null;
}

/** A value as text, from its format (D187): `formatValue(123450, { kind:
 * "money", currency: "EUR" }, "en-GB")` is "€1,234.50". Missing is "—"; a number
 * that is not finite, or a time that cannot be read, is "–". The minus is U+2212
 * in every locale. `formats` is a locale or `PsiProvider`'s settings. In a
 * component, `useFormat()` passes them for you. */
export function formatValue(value: string | number | null | undefined, format: ValueFormat, formats?: string | PsiFormats): string {
  if (value === null || value === undefined) return MISSING;
  const all: PsiFormats = typeof formats === "string" ? { locale: formats } : (formats ?? {});
  if (format.kind === "label") return typeof value === "number" && !Number.isFinite(value) ? UNREADABLE : String(value);
  if (format.kind === "time") {
    const time = parseTime(value, format, all);
    if (!time) return UNREADABLE;
    const text = dateFormatter(all.locale, { ...timeOptions(time.grain, all.locale), timeZone: "UTC" }).format(time.wall);
    const zone = format.showTimeZone ? zoneName(value, format, all, time.grain) : null;
    return zone ? `${text} ${zone}` : text;
  }
  const n = numberOf(value);
  return n === null ? UNREADABLE : formatNumber(n, format, all);
}

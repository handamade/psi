import { dateFormatter, numberFormatter } from "../format/formatters.js";
import { plainText } from "./dateText.js";
import type { FieldForm } from "./fieldForm.js";

/** How precise the time beside a date is (D210). */
export type TimePrecision = "minute" | "second";

/** How a locale writes a time of day, read from Intl. */
export interface TimePattern {
  separator: string;
  /** The words for before and after noon; null on a 24 hour clock. */
  periods: readonly [string, string] | null;
  periodFirst: boolean;
  /** Between the word and the digits. */
  gap: string;
  numerals: readonly string[];
}

const cache = new Map<string, TimePattern>();

export function timePatternOf(locale: string | undefined): TimePattern {
  const key = locale ?? "";
  const known = cache.get(key);
  if (known) return known;
  const format = dateFormatter(locale, { calendar: "gregory", timeZone: "UTC", hour: "2-digit", minute: "2-digit" });
  const parts = (hour: number) => format.formatToParts(hour * 3_600_000);
  const word = (hour: number) => parts(hour).find(({ type }) => type === "dayPeriod")?.value;
  const [am, pm] = [word(9), word(15)];
  const morning = parts(9);
  const at = (type: string) => morning.findIndex((part) => part.type === type);
  const between = morning.slice(at("hour") + 1, at("minute")).map(({ value }) => value).join("").trim();
  const periodFirst = at("dayPeriod") >= 0 && at("dayPeriod") < at("hour");
  const beside = morning[periodFirst ? at("dayPeriod") + 1 : at("dayPeriod") - 1];
  const digits = numberFormatter(locale, { useGrouping: false });
  const pattern: TimePattern = {
    // Canadian French has "h" and "min" there.
    separator: between === "." ? "." : ":",
    periods: am !== undefined && pm !== undefined && am !== pm ? [am, pm] : null,
    periodFirst,
    gap: beside?.type === "literal" ? " " : "",
    numerals: Array.from({ length: 10 }, (_, n) => digits.format(n)),
  };
  cache.set(key, pattern);
  return pattern;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?$/;

/** A plain time cut or filled to its precision, or null when it is none. */
export function fitTime(time: string, precision: TimePrecision): string | null {
  const found = TIME.exec(time);
  if (!found) return null;
  const [, hour, minute, second = "00"] = found;
  return precision === "second" ? `${hour}:${minute}:${second}` : `${hour}:${minute}`;
}

const withPeriod = (digits: string, period: string, { periodFirst, gap }: TimePattern) =>
  periodFirst ? `${period}${gap}${digits}` : `${digits}${gap}${period}`;

/** The time in the locale's form, as precise as it is. */
export function writeTime(time: string, pattern: TimePattern): string {
  const [hour, ...rest] = time.split(":") as [string, ...string[]];
  const { periods, separator, numerals } = pattern;
  const shown = periods ? String(Number(hour) % 12 || 12).padStart(2, "0") : hour;
  const digits = [shown, ...rest].join(separator).replace(/\d/g, (digit) => numerals[Number(digit)]!);
  return periods ? withPeriod(digits, periods[Number(hour) < 12 ? 0 : 1], pattern) : digits;
}

const DIGITS = /^(\D*)(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(\D*)$/;
const bare = (word: string) => word.replace(/[\s.]/g, "").toLowerCase();

interface ReadOptions {
  precision: TimePrecision;
  /** Not in the middle of typing: missing seconds are none. */
  settled: boolean;
  /** The text is a form that has no word for before and after noon. */
  clock24?: boolean;
}

/** What typed text says, or undefined for text that is no time or could be two. */
export function readTime(text: string, { periods, numerals }: TimePattern, { precision, settled, clock24 = false }: ReadOptions): string | undefined {
  const found = DIGITS.exec(plainText(text, numerals).trim());
  if (!found) return undefined;
  const words = [found[1]!, found[5]!].map(bare).filter(Boolean);
  if (words.length > 1) return undefined;
  let hour = Number(found[2]);
  if (words.length === 1) {
    const [am, pm] = [["am", "a", bare(periods?.[0] ?? "")], ["pm", "p", bare(periods?.[1] ?? "")]] as const;
    const after = pm.includes(words[0]!);
    if ((!after && !am.includes(words[0]!)) || hour < 1 || hour > 12) return undefined;
    hour = (hour % 12) + (after ? 12 : 0);
  } else if (periods && !clock24 && hour >= 1 && hour <= 12) return undefined;
  const second = found[4];
  if (precision === "second" ? second === undefined && !settled : second !== undefined && second !== "00") return undefined;
  return fitTime(`${String(hour).padStart(2, "0")}:${found[3]}:${second ?? "00"}`, precision) ?? undefined;
}

/** `HH:MM:SS` in the locale's own letters, as the date's placeholder. */
export function timePlaceholder(pattern: TimePattern, locale: string | undefined, precision: TimePrecision): string {
  const names = new Intl.DisplayNames(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale, { type: "dateTimeField" });
  const hints = (["hour", "minute", "second"] as const).map((unit) => {
    const word = names.of(unit) ?? unit;
    const letter = [...word][0]!;
    const capital = letter.toLocaleUpperCase(locale);
    return capital === letter.toLocaleLowerCase(locale) ? word : capital.repeat(2);
  });
  if (hints[0] === hints[2]) hints[0] = "HH";
  const shown = (precision === "second" ? hints : hints.slice(0, 2)).join(pattern.separator);
  return pattern.periods ? withPeriod(shown, pattern.periods[0], pattern) : shown;
}

/** A field that holds a time alone, in the panel. */
export function timeForm(locale: string | undefined, precision: TimePrecision): FieldForm {
  const pattern = timePatternOf(locale);
  return {
    key: `${locale ?? ""}|${precision}`,
    placeholder: timePlaceholder(pattern, locale, precision),
    fit: (time) => fitTime(time, precision) ?? time,
    write: (time) => writeTime(time, pattern),
    read: (text, settled) => (text.trim() === "" ? null : readTime(text, pattern, { precision, settled })),
  };
}

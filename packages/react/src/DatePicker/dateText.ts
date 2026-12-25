import { toIso } from "../Calendar/isoDate.js";
import { dateFormatter, numberFormatter } from "../format/formatters.js";

type Unit = "day" | "month" | "year";

/** How a date is typed and shown (D203): three numbers in an order, and what
 * stands between them. */
export interface DatePattern {
  units: readonly { unit: Unit; digits: number }[];
  /** Between the first two, and the last two. */
  between: readonly [string, string];
  /** The locale's ten digits, zero first. */
  numerals: readonly string[];
}

/** Direction marks: invisible, and part of how `ar` writes a date. */
const DIRECTION = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const LETTERS: Record<string, Unit> = { d: "day", M: "month", y: "year" };
const FORMAT = /^(d{1,2}|M{1,2}|yyyy)([^\p{L}\p{N}]+)(d{1,2}|M{1,2}|yyyy)([^\p{L}\p{N}]+)(d{1,2}|M{1,2}|yyyy)$/u;

/** Whether a form can be read back. After a year the month follows: `2026-04-03`
 * means one day everywhere, so `yyyy-dd-MM` would be read as another. */
const inOrder = (units: DatePattern["units"]) => units[2]!.unit === "year" || (units[0]!.unit === "year" && units[1]!.unit === "month");

const cache = new Map<string, DatePattern>();
const reported = new Set<string>();

/** The locale's own order and separators, or `format`'s. */
export function patternOf(locale: string | undefined, format?: string): DatePattern {
  const key = `${locale ?? ""}|${format ?? ""}`;
  const known = cache.get(key);
  if (known) return known;
  const digits = numberFormatter(locale, { useGrouping: false });
  const numerals = Array.from({ length: 10 }, (_, n) => digits.format(n));
  const pattern = { ...(format === undefined ? localeForm(locale) : (ownForm(format) ?? localeForm(locale))), numerals };
  cache.set(key, pattern);
  return pattern;
}

function localeForm(locale: string | undefined): Omit<DatePattern, "numerals"> {
  const parts = dateFormatter(locale, {
    calendar: "gregory", timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(0);
  const units: { unit: Unit; digits: number }[] = [];
  const between = ["", "", "", ""];
  // What comes before the first number or after the last, as in "2026. 12. 24.", is left out.
  for (const { type, value } of parts) {
    if (type === "day" || type === "month" || type === "year") units.push({ unit: type, digits: type === "year" ? 4 : 2 });
    else between[units.length] += value.replace(DIRECTION, "");
  }
  // Kyrgyz has the day before the month there.
  if (!inOrder(units)) units.sort((a, b) => ["year", "month", "day"].indexOf(a.unit) - ["year", "month", "day"].indexOf(b.unit));
  return { units, between: [between[1]!, between[2]!] };
}

function ownForm(format: string): Omit<DatePattern, "numerals"> | null {
  const found = FORMAT.exec(format);
  const units = found ? [found[1]!, found[3]!, found[5]!].map((run) => ({ unit: LETTERS[run[0]!]!, digits: run.length })) : [];
  const readable = [found?.[2], found?.[4]].every((between) => ONE_SEPARATOR.test(between ?? ""));
  if (readable && new Set(units.map(({ unit }) => unit)).size === 3 && inOrder(units)) return { units, between: [found![2]!, found![4]!] };
  if (process.env.NODE_ENV !== "production" && !reported.has(format)) {
    reported.add(format);
    console.error(`DatePicker: "${format}" is not a format. Pass day, month and year, the year last or as in "yyyy-MM-dd", with one of . , / - or a space between them, such as "dd/MM/yyyy".`);
  }
  return null;
}

const joined = (parts: readonly string[], [first, second]: DatePattern["between"]) =>
  `${parts[0]}${first}${parts[1]}${second}${parts[2]}`;

/** `DD/MM/YYYY`, in the locale's own letters: `TT.MM.JJJJ` in German. In a script
 * without capitals each part is the whole word. */
export function placeholderOf({ units, between }: DatePattern, locale: string | undefined): string {
  const names = new Intl.DisplayNames(locale ?? new Intl.DateTimeFormat().resolvedOptions().locale, { type: "dateTimeField" });
  const hints = units.map(({ unit, digits }) => {
    const word = names.of(unit) ?? unit;
    const letter = [...word][0]!;
    const capital = letter.toLocaleUpperCase(locale);
    return capital === letter.toLocaleLowerCase(locale) ? word : capital.repeat(unit === "year" ? digits : 2);
  });
  return joined(hints, between);
}

/** The date in the field's form. */
export function writeDate(date: string, { units, between, numerals }: DatePattern): string {
  const [year, month, day] = date.split("-") as [string, string, string];
  const of = { year, month, day };
  const parts = units.map(({ unit, digits }) => {
    const text = digits === 1 ? String(Number(of[unit])) : of[unit];
    return text.replace(/\d/g, (digit) => numerals[Number(digit)]!);
  });
  return joined(parts, between);
}

/** The zeros of digits read in every locale: Arabic, Persian. */
const ZEROS = [0x0660, 0x06f0];

/** ASCII digits for the locale's own and every other kind, and ASCII for the
 * full-width forms that an input method types: `２０２６／１２／２４`. */
export function plainText(text: string, numerals: readonly string[]): string {
  let out = "";
  for (const char of text.replace(DIRECTION, "")) {
    const code = char.codePointAt(0)!;
    const own = numerals.indexOf(char);
    const zero = ZEROS.find((z) => code >= z && code < z + 10);
    if (own >= 0) out += own;
    else if (zero !== undefined) out += code - zero;
    else out += code >= 0xff01 && code <= 0xff5e ? String.fromCharCode(code - 0xfee0) : char;
  }
  return out;
}

/** Three numbers, with one separator or spaces between each two: also the comma
 * and the Arabic decimal mark, which a phone's number pad has. One may follow
 * the last, as Korean and Hungarian write it. */
const SEPARATOR = String.raw`\s*[.,/\-\u066b\u2010-\u2015\u2212\u30fb]?\s*`;
const THREE = new RegExp(String.raw`^(\d{1,4})(?!\d)${SEPARATOR}(\d{1,2})(?!\d)${SEPARATOR}(\d{1,4})\.?$`);
const ONE_SEPARATOR = new RegExp(`^${SEPARATOR}$`);
const EIGHT = /^\d{8}$/;

interface ReadOptions {
  /** Not in the middle of typing: a two-digit year counts. */
  settled: boolean;
  today: string;
  min: string | null;
  max: string | null;
}

/** What typed text says: a date, null for an empty field, or undefined for text
 * that is no date or could be two. */
export function readDate(text: string, pattern: DatePattern, options: ReadOptions): string | null | undefined {
  const plain = plainText(text, pattern.numerals).trim();
  if (plain === "") return null;
  const order = pattern.units.map(({ unit }) => unit);

  let numbers: string[];
  let units = order;
  if (EIGHT.test(plain)) {
    let at = 0;
    numbers = order.map((unit) => plain.slice(at, (at += unit === "year" ? 4 : 2)));
  } else {
    const found = THREE.exec(plain);
    if (!found) return undefined;
    numbers = found.slice(1);
    // No pattern has its year first and then the day.
    if (numbers[0]!.length === 4) units = ["year", "month", "day"];
  }

  const of = Object.fromEntries(units.map((unit, i) => [unit, numbers[i]!])) as Record<Unit, string>;
  if (of.day.length > 2 || of.month.length > 2) return undefined;
  const [month, day] = [Number(of.month), Number(of.day)];
  if (of.year.length === 4) {
    // "0026" is a year on its way, or a slip.
    return Number(of.year) < 1000 ? undefined : (toIso(Number(of.year), month, day) ?? undefined);
  }
  if (of.year.length !== 2 || !options.settled) return undefined;

  const { today, min, max } = options;
  const nearest = nearYear(Number(of.year), Number(today.slice(0, 4)));
  const allowed = (date: string | null) => date !== null && (min === null || date >= min) && (max === null || date <= max);
  const [date, earlier, later] = [nearest, nearest - 100, nearest + 100].map((year) => toIso(year, month, day)) as [string | null, string | null, string | null];
  return [date, later, earlier].find(allowed) ?? date ?? undefined;
}

/** From 80 years back to 19 ahead. */
function nearYear(twoDigits: number, thisYear: number): number {
  const from = thisYear - 80;
  return from + ((((twoDigits - from) % 100) + 100) % 100);
}


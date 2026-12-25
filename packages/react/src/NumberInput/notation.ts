import { toDecimal } from "./decimal.js";

/** How a locale writes a number, read from Intl (D178). Internal to NumberInput:
 * it writes and reads with the same marks, so a field reads what it shows. */
export interface Notation {
  decimal: string;
  group: string;
  /** What comes before a negative number: the minus, and in some locales a
   * direction mark before it. */
  minus: string;
  /** Ten digits, zero first. */
  digits: readonly string[];
  /** Digits in the last group, and in the groups before it (`en-IN`: 3 and 2). */
  primary: number;
  secondary: number;
  /** Digits before the first grouping mark, at least (`es`: 2, so 1234 has none). */
  leading: number;
}

const cache = new Map<string, Notation>();

/** The runtime's own locale without a tag. */
export function notationOf(locale?: string): Notation {
  const key = locale ?? "";
  const known = cache.get(key);
  if (known) return known;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const parts = format.formatToParts(-1234567890.5);
  const first = parts.findIndex((part) => part.type === "integer");
  const groups = parts.filter((part) => part.type === "integer").map((part) => [...part.value].length);
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const notation: Notation = {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    group: parts.find((part) => part.type === "group")?.value ?? "",
    minus: parts.slice(0, first).map((part) => part.value).join(""),
    digits: Array.from({ length: 10 }, (_, n) => plain.format(n)),
    primary: groups.at(-1)!,
    secondary: groups.at(-2) ?? groups.at(-1)!,
    leading: format.formatToParts(1234).some((part) => part.type === "group") ? 1 : 2,
  };
  cache.set(key, notation);
  return notation;
}

/** A canonical decimal in the locale's notation. */
export function writeNumber(value: string, notation: Notation, grouping: boolean): string {
  const negative = value.startsWith("-");
  const [integer, fraction] = value.slice(negative ? 1 : 0).split(".") as [string, string?];
  const { primary, secondary, leading, group } = notation;
  const groups = [integer];
  if (grouping && group && integer.length >= primary + leading) {
    groups[0] = integer.slice(-primary);
    for (let end = integer.length - primary; end > 0; end -= secondary) {
      groups.unshift(integer.slice(Math.max(0, end - secondary), end));
    }
  }
  const own = (digits: string) => digits.replace(/\d/g, (digit) => notation.digits[Number(digit)]!);
  return (
    (negative ? notation.minus : "") +
    groups.map(own).join(group) +
    (fraction === undefined ? "" : notation.decimal + own(fraction))
  );
}

/** Text the field wrote, without its grouping marks. */
export const withoutGrouping = (text: string, { group }: Notation): string => (group ? text.split(group).join("") : text);

/** Direction marks: invisible, and part of how `ar`, `fa` and `he` write a minus. */
const DIRECTION = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** The zero of each set of digits read in every locale: Arabic, Persian. */
const ZEROS = [0x0660, 0x06f0];

/** One spelling for characters that mean the same: any space, any apostrophe,
 * any minus, any set of digits, and full-width forms as their ASCII ones. A tab
 * or a line break is no space: it stands between two numbers, as in two cells of
 * a spreadsheet. Not NFKC, which turns 10² into 102. */
function normalise(text: string, notation?: Notation): string {
  let out = "";
  for (const char of text.replace(DIRECTION, "")) {
    const code = char.codePointAt(0)!;
    const zero = ZEROS.find((z) => code >= z && code < z + 10);
    const own = notation ? notation.digits.indexOf(char) : -1;
    if (own >= 0) out += own;
    else if (zero !== undefined) out += code - zero;
    else if (code >= 0xff01 && code <= 0xff5e) out += String.fromCharCode(code - 0xfee0);
    else if (/[^\S\t\n\v\f\r\u0085\u2028\u2029]/.test(char)) out += " ";
    else if (/[\u2018\u2019\u02bc]/.test(char)) out += "'";
    else if (/[\u2212\ufe63]/.test(char)) out += "-";
    else out += char;
  }
  return out.trim();
}

/** The digits of a whole number, or null when its groups are not well formed. */
function readInteger(text: string, notation: Notation, grouping: boolean): string | null {
  if (/^\d*$/.test(text)) return text;
  const mark = /[^\d]/.exec(text)![0];
  // A space or an apostrophe is a decimal mark nowhere. The locale's own point
  // or comma is one elsewhere, so a field that shows no grouping refuses it.
  const own = normalise(notation.group) || (/\s/.test(notation.group) ? " " : "");
  if (!(mark === " " || mark === "'" || (grouping && mark === own))) return null;
  const groups = text.split(mark);
  if (!groups.every((group) => /^\d+$/.test(group)) || groups[0]!.startsWith("0")) return null;
  const wellFormed = (primary: number, secondary: number) =>
    groups.every((group, i) =>
      i === groups.length - 1 ? group.length === primary : i === 0 ? group.length <= secondary : group.length === secondary,
    );
  return wellFormed(notation.primary, notation.secondary) || wellFormed(3, 3) ? groups.join("") : null;
}

/** The canonical decimal the text says in this locale, or null when it says none
 * or could be read two ways. */
export function readNumber(
  text: string,
  notation: Notation,
  { grouping, prefix, unit }: { grouping: boolean; prefix?: string; unit?: string },
): string | null {
  let body = normalise(text, notation);
  const suffix = unit ? normalise(unit) : "";
  if (suffix && body.endsWith(suffix)) body = body.slice(0, -suffix.length).trimEnd();
  // "-$5", "$-5" and "$5": the sign on either side of what stands before.
  const before = prefix ? normalise(prefix) : "";
  let sign = "";
  const takeSign = () => {
    if (sign !== "" || !/^[+-]/.test(body)) return;
    sign = body[0]!;
    body = body.slice(1);
  };
  takeSign();
  if (before && body.trimStart().startsWith(before)) {
    body = body.trimStart().slice(before.length).trimStart();
    takeSign();
  }
  const [whole, fraction, ...more] = body.split(normalise(notation.decimal));
  if (more.length > 0 || !/^\d*$/.test(fraction ?? "")) return null;
  const integer = readInteger(whole!, notation, grouping);
  if (integer === null || !(integer || fraction)) return null;
  return toDecimal(`${sign}${integer}${fraction ? `.${fraction}` : ""}`);
}

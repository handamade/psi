import type { NumberPart } from "../format/formatValue.js";
import { notationOf } from "../NumberInput/notation.js";

/** One piece of a written number: a digit, or anything beside the digits. */
export interface Cell {
  /** The same in two numbers when it is the same place: "0" for the units, "3" for
   * the thousands, "-1" for the tenths. Another currency or another unit is another
   * piece, so its text is in the key. */
  key: string;
  text: string;
  /** Where it starts in the whole text. */
  at: number;
  /** 0 to 9, or null for what is no digit. */
  digit: number | null;
}

export function cellsOf(parts: readonly NumberPart[], locale: string | undefined): Cell[] {
  const { digits } = notationOf(locale);
  let whole = parts.reduce((n, part) => n + (part.type === "integer" ? [...part.value].length : 0), 0);
  let fraction = 0;
  let at = 0;
  let started = false;
  const seen = new Map<string, number>();
  const cells: Cell[] = [];
  const add = (key: string, text: string, digit: number | null) => {
    const again = seen.get(key) ?? 0;
    seen.set(key, again + 1);
    cells.push({ key: again ? `${key}#${again}` : key, text, at, digit });
    at += text.length;
  };
  for (const { type, value } of parts) {
    if (type === "integer" || type === "fraction") {
      started = true;
      for (const char of value) add(String(type === "integer" ? --whole : --fraction), char, digits.indexOf(char));
    } else if (type === "group") add(`${whole}${value}`, value, null);
    else if (type === "decimal") add(value, value, null);
    else add(`${started ? ">" : "<"}${value}`, value, null);
  }
  return cells;
}

/** Where a digit is: the one it turns to, and how many lines it still has to go.
 * `off` is above 0 when it turns up. At rest it is 0. */
export interface Turning {
  digit: number;
  off: number;
}

const wrap = (n: number) => ((n % 10) + 10) % 10;

/** How many lines a digit turns to get to `to`: above 0 is up. It goes the way the
 * amount goes, as a counter does, and passes 9 and 0 on the way. */
export function turnOf({ digit, off }: Turning, to: number, grows: boolean): number {
  if (digit === to) return off;
  const shown = digit - off;
  const lines = grows ? wrap(to - shown) : -wrap(shown - to);
  // It has only just passed that one: back a little, not all the way round.
  return Math.abs(lines) > 9 ? lines - Math.sign(lines) * 10 : lines;
}

/** The digits that turn through on the way to `to`, from top to bottom. */
export function passed(to: number, lines: number): number[] {
  const count = Math.ceil(Math.abs(lines));
  return Array.from({ length: count }, (_, i) => wrap(lines > 0 ? to - count + i : to + 1 + i));
}

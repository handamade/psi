import { fractionLength, padFraction, toDecimal } from "../NumberInput/decimal.js";
import { notationOf, writeNumber } from "../NumberInput/notation.js";

export interface WrittenPrice {
  /** The whole price. The three parts, joined, are the same text. */
  text: string;
  /** Before the two large digits. */
  lead: string;
  pips: string;
  /** After them. */
  rest: string;
  /** Whether it has more decimals than the app said. */
  tooLong: boolean;
}

/** The last even decimal place: 4 of 5 and of 4, 2 of 3 and of 2. */
export const pipPlace = (decimals: number): number => decimals - (decimals % 2);

/** A price in the locale's notation, cut around its pips (D223); null for what is
 * not a number. Every digit is kept, and only zeros are added. */
export function writePrice(
  value: string | number,
  { decimals, pipDecimals = pipPlace(decimals), locale }: { decimals: number; pipDecimals?: number; locale?: string },
): WrittenPrice | null {
  const exact = toDecimal(value);
  if (exact === null) return null;
  const padded = padFraction(exact, Math.max(decimals, pipDecimals));
  const notation = notationOf(locale);
  // The minus of formatValue. A locale's direction mark beside it stays.
  const text = writeNumber(padded, { ...notation, minus: notation.minus.replace("-", "\u2212") }, true);
  const chars = [...text];
  /** Digits still to pass, from the end, before the pips. */
  let after = fractionLength(padded) - pipDecimals;
  let end = chars.length;
  let start = 0;
  let large = 0;
  for (let i = chars.length - 1; i >= 0; i--) {
    if (!notation.digits.includes(chars[i]!)) continue;
    if (after > 0) after--;
    else {
      if (large === 0) end = i + 1;
      start = i;
      if (++large === 2) break;
    }
  }
  const cut = (from: number, to?: number) => chars.slice(from, to).join("");
  return { text, lead: cut(0, start), pips: cut(start, end), rest: cut(end), tooLong: fractionLength(padded) > Math.max(decimals, pipDecimals) };
}

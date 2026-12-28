import { describe, expect, it } from "vitest";
import { formatValue, numberParts } from "../format/formatValue.js";
import type { ValueFormat } from "../format/formatValue.js";
import { cellsOf, passed, turnOf } from "./turns.js";

const eur: ValueFormat = { kind: "money", currency: "EUR" };
const cells = (value: number, format: ValueFormat, locale: string) => cellsOf(numberParts(value, format, { locale })!, locale);
const keys = (value: number, format: ValueFormat = eur, locale = "en-GB") => cells(value, format, locale).map((c) => c.key);

describe("the parts of a number (D233)", () => {
  const formats: ValueFormat[] = [
    eur,
    { kind: "count" },
    { kind: "rate", decimals: 5 },
    { kind: "percent", signed: true },
    { ...eur, notation: "compact" },
    { kind: "count", notation: "short" },
  ];
  it.each(["en-GB", "de", "fr", "tr", "sv", "ja", "ar-EG", "he", "fa", "hi-IN-u-nu-deva", "zh-u-nu-hanidec", "ff-Adlm-u-nu-adlm"])("in %s are the text of formatValue, and every digit is found", (locale) => {
    for (const format of formats) {
      for (const value of [0, 7, -0.004, 1234567.891, -98765432, 1e12]) {
        const text = formatValue(value, format, locale);
        const parts = numberParts(value, format, { locale })!;
        expect(parts.map((p) => p.value).join("")).toBe(text);
        const all = cellsOf(parts, locale);
        expect(all.map((c) => c.text).join("")).toBe(text);
        for (const cell of all) expect(text.slice(cell.at, cell.at + cell.text.length)).toBe(cell.text);
        expect(new Set(all.map((c) => c.key)).size).toBe(all.length);
        for (const cell of all) expect(cell.digit === null).toBe(!/^\p{Nd}$|^[〇一二三四五六七八九]$/u.test(cell.text));
      }
    }
  });
  it("has none for what is no number", () => {
    for (const value of [null, undefined, NaN, "n/a"]) expect(numberParts(value, eur, {})).toBeNull();
  });
});

describe("a digit is known by its place", () => {
  it("counts whole digits from the mark to the left, and decimals to the right", () => {
    expect(cells(123450, eur, "en-GB").map((c) => [c.key, c.digit])).toEqual([
      ["<€", null], ["3", 1], ["3,", null], ["2", 2], ["1", 3], ["0", 4], [".", null], ["-1", 5], ["-2", 0],
    ]);
  });
  it("keeps the places when a digit is gained, wherever the currency stands", () => {
    for (const locale of ["en-GB", "de"]) {
      const before = keys(95000, eur, locale);
      const after = keys(105000, eur, locale);
      expect(before.every((key) => after.includes(key))).toBe(true);
      expect(after.filter((key) => !before.includes(key))).toEqual(["3", locale === "de" ? "3." : "3,"]);
    }
  });
  it("another unit or another sign is another piece", () => {
    const short: ValueFormat = { kind: "count", notation: "short", decimals: 0 };
    expect(keys(5_000, short)).toEqual(["0", ">k"]);
    expect(keys(-5_000_000, short)).toEqual(["<\u2212", "0", ">m"]);
  });
});

describe("how far a digit turns, in lines", () => {
  const still = (digit: number) => ({ digit, off: 0 });
  it("goes the way the amount goes, by way of 9 and 0 as a counter does", () => {
    expect(turnOf(still(3), 5, true)).toBe(2);
    expect(turnOf(still(9), 0, true)).toBe(1);
    expect(turnOf(still(5), 3, true)).toBe(8);
    expect(turnOf(still(5), 3, false)).toBe(-2);
    expect(turnOf(still(0), 9, false)).toBe(-1);
  });
  it("does not turn when it stays, whichever way the rest goes", () => {
    expect(turnOf(still(4), 4, true)).toBe(0);
    expect(turnOf(still(4), 4, false)).toBe(0);
  });
  it("goes on from half a digit", () => {
    // On its way from 3 to 8, at 7.3.
    const at = { digit: 8, off: 0.7 };
    expect(turnOf(at, 8, true)).toBeCloseTo(0.7);
    expect(turnOf(at, 9, true)).toBeCloseTo(1.7);
    expect(turnOf(at, 7, false)).toBeCloseTo(-0.3);
    expect(turnOf(at, 8, false)).toBeCloseTo(0.7);
  });
  it("does not go round for a digit it has only just passed", () => {
    expect(turnOf({ digit: 8, off: 0.95 }, 7, true)).toBeCloseTo(-0.05);
    expect(turnOf({ digit: 2, off: -0.95 }, 3, false)).toBeCloseTo(0.05);
  });
  it("draws the digits it passes and no more", () => {
    expect(passed(0, 1)).toEqual([9]);
    expect(passed(8, 0.7)).toEqual([7]);
    expect(passed(2, 3.2)).toEqual([8, 9, 0, 1]);
    expect(passed(3, -2)).toEqual([4, 5]);
    expect(passed(3, 0)).toEqual([]);
  });
});

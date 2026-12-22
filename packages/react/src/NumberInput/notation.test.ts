import { describe, expect, it } from "vitest";
import { notationOf, readNumber, withoutGrouping, writeNumber } from "./notation.js";

const read = (text: string, locale: string, options: { grouping?: boolean; unit?: string } = {}) =>
  readNumber(text, notationOf(locale), { grouping: options.grouping ?? true, unit: options.unit });
const write = (value: string, locale: string, grouping = true) => writeNumber(value, notationOf(locale), grouping);
/** Spaces a test can show. */
const shown = (text: string) => text.replace(/[\u00a0\u202f]/g, "_").replace(/\u2019/g, "'");

describe("writeNumber: the locale's own notation (D178)", () => {
  it.each([
    ["en", "1234567.50", "1,234,567.50"],
    ["de", "1234567.50", "1.234.567,50"],
    ["fr", "1234567.50", "1_234_567,50"],
    ["de-CH", "1234567.50", "1'234'567.50"],
    ["en-IN", "1234567.50", "12,34,567.50"],
    ["ar-EG", "1234.50", "١٬٢٣٤٫٥٠"],
    ["fa", "1234.50", "۱٬۲۳۴٫۵۰"],
    ["en", "999", "999"],
    ["en", "-1234", "-1,234"],
  ])("%s writes %s as %s", (locale, value, expected) => {
    expect(shown(write(value, locale))).toBe(expected);
  });

  it("follows the locale's shortest number that is grouped", () => {
    expect(write("1234", "es")).toBe("1234");
    expect(write("12345", "es")).toBe("12.345");
  });

  it("leaves grouping out when asked, and keeps every digit", () => {
    expect(write("1234567.50", "de", false)).toBe("1234567,50");
    expect(write("123456789012345678901234567890.123456789", "en", false)).toBe("123456789012345678901234567890.123456789");
  });

  it("agrees with Intl", () => {
    for (const locale of ["en", "de", "fr", "de-CH", "en-IN", "es", "pl", "sv", "ar-EG", "fa", "he", "mr", "tr", "my"]) {
      const intl = new Intl.NumberFormat(locale, { minimumFractionDigits: 2 });
      for (const n of [0, 5, 999, 1234, 12345, 1234567.25, -1234.5, -0.25]) {
        expect(write(n.toFixed(2), locale), `${locale} ${n}`).toBe(intl.format(n));
      }
    }
  });
});

describe("readNumber", () => {
  it.each([
    ["en", "1,234.5", "1234.5"],
    ["en", "1234.50", "1234.50"],
    ["en", "1,234", "1234"],
    ["en", " 12 ", "12"],
    ["en", ".5", "0.5"],
    ["en", "5.", "5"],
    ["en", "+5", "5"],
    ["en", "-5", "-5"],
    ["en", "\u22125", "-5"],
    ["en", "1 234.5", "1234.5"],
    ["de", "1.234,5", "1234.5"],
    ["de", "12,5", "12.5"],
    ["de", "1 234,5", "1234.5"],
    ["fr", "1\u202f234,5", "1234.5"],
    ["fr", "1\u00a0234,5", "1234.5"],
    ["fr", "1 234,5", "1234.5"],
    ["de-CH", "1'234.5", "1234.5"],
    ["de-CH", "1\u2019234.5", "1234.5"],
    ["en-IN", "12,34,567", "1234567"],
    ["en-IN", "1,234,567", "1234567"],
    ["ar-EG", "١٬٢٣٤٫٥", "1234.5"],
    ["ar-EG", "1٬234٫5", "1234.5"],
    ["ar-EG", "\u061c-٥", "-5"],
    ["fa", "٤۵", "45"],
    ["ja", "１２．５", "12.5"],
  ])("%s reads %s as %s", (locale, text, expected) => {
    expect(read(text, locale)).toBe(expected);
  });

  it.each([
    ["en", "1,5"], ["en", "1,50"], ["en", "0,123"], ["en", "1.234,5"], ["en", "1,2345"], ["en", "1234,567"],
    ["en", "12,34,567"], ["en", ",123"], ["en", "1,234 567"], ["en", "1.2.3"], ["en", "1e5"], ["en", "1m"], ["en", "250k"],
    ["en", "abc"], ["en", "."], ["en", "-"], ["en", "--5"], ["en", "5-"], ["en", "(5)"], ["en", "10²"], ["en", "½"], ["en", "$5"],
    ["en", "1.234,567"], ["en", "1.5,0"],
    ["de", "1.5"], ["de", "1.50"], ["de", "1,234.5"], ["de", "0.123"],
    ["fr", "1.5"], ["fr", "1,234,5"],
    ["ar-EG", "1.5"],
  ])("%s refuses %s", (locale, text) => {
    expect(read(text, locale)).toBeNull();
  });

  it("without grouping, a point or comma that would group is refused, a space is not", () => {
    expect(read("1.085", "de", { grouping: false })).toBeNull();
    expect(read("1,085", "en", { grouping: false })).toBeNull();
    expect(read("1 085", "en", { grouping: false })).toBe("1085");
    expect(read("1,085", "de", { grouping: false })).toBe("1.085");
  });

  it("drops the field's own unit from the end, and no other", () => {
    expect(read("12.5 %", "en", { unit: "%" })).toBe("12.5");
    expect(read("12.5%", "en", { unit: "%" })).toBe("12.5");
    expect(read("5 kg", "en", { unit: "kg" })).toBe("5");
    expect(read("%", "en", { unit: "%" })).toBeNull();
    expect(read("12.5 %", "en")).toBeNull();
    expect(read("5 lb", "en", { unit: "kg" })).toBeNull();
  });

  it("reads back everything it writes", () => {
    for (const locale of ["en", "de", "fr", "de-CH", "en-IN", "es", "pl", "sv", "ar", "ar-EG", "fa", "he", "mr", "tr", "my"]) {
      for (const value of ["0", "0.5", "-0.25", "999", "1234", "-1234.50", "12345678901234567890.123"]) {
        expect(read(write(value, locale), locale), `${locale} ${value}`).toBe(value);
        expect(read(write(value, locale, false), locale), `${locale} ${value} ungrouped`).toBe(value);
      }
    }
  });
});

it("withoutGrouping removes the locale's grouping mark only", () => {
  expect(withoutGrouping("1.234,50", notationOf("de"))).toBe("1234,50");
  expect(withoutGrouping(write("1234.5", "fr"), notationOf("fr"))).toBe("1234,5");
});

describe("two numbers in one paste (D178)", () => {
  it.each(["100\t200", "1\t234", "100\n200"])("refuses %j: a tab or a line break never groups", (text) => {
    expect(readNumber(text, notationOf("en"), { grouping: true })).toBeNull();
    expect(readNumber(text, notationOf("fr"), { grouping: true })).toBeNull();
  });
  it("one cell of a spreadsheet, with its tab or line break after it, is one number", () => {
    expect(readNumber("1,234\t\n", notationOf("en"), { grouping: true })).toBe("1234");
  });
});

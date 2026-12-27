import { describe, expect, it, vi } from "vitest";
import { formatValue } from "./formatValue.js";
import type { ValueFormat } from "./formatValue.js";
import { cachedFormatters } from "./formatters.js";

const L = "en-GB";
const eur: ValueFormat = { kind: "money", currency: "EUR" };
const count: ValueFormat = { kind: "count" };
const percent: ValueFormat = { kind: "percent" };
const MINUS = "\u2212";
/** Intl's narrow and no-break spaces, as plain ones. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ").replace(/[\u061c\u200e\u200f]/g, "");

describe("each kind", () => {
  it("money: integer minor units with the currency's own places", () => {
    expect(formatValue(123450, eur, L)).toBe("€1,234.50");
    expect(formatValue(1234, { kind: "money", currency: "JPY" }, L)).toBe("JP¥1,234");
    expect(formatValue(1234, { kind: "money", currency: "KWD" }, L)).toMatch(/1\.234$/);
  });
  it("money in whole units: decimals 0", () => {
    expect(formatValue(123450, { ...eur, decimals: 0 }, L)).toBe("€1,235");
  });
  it("money without a currency throws", () => {
    expect(() => formatValue(1, { kind: "money" }, L)).toThrow(/currency/);
  });
  it("count: up to three places; rate: four, or what it is given", () => {
    expect(formatValue(12345.6789, count, L)).toBe("12,345.679");
    expect(formatValue(1.0845, { kind: "rate" }, L)).toBe("1.0845");
    expect(formatValue(1.08, { kind: "rate", decimals: 5 }, L)).toBe("1.08000");
    expect(formatValue(151.2, { kind: "rate", decimals: [0, 3] }, L)).toBe("151.2");
  });
  it("percent: points, one place, with no float noise", () => {
    expect(formatValue(12.46, percent, L)).toBe("12.5%");
    expect(formatValue(0.07, { ...percent, decimals: 2 }, L)).toBe("0.07%");
    expect(formatValue(1.005, { ...percent, decimals: 2 }, L)).toBe("1.01%");
    expect(formatValue(1e-7, { ...percent, decimals: [0, 9] }, L)).toBe("0.0000001%");
  });
  it("a label is its text", () => {
    expect(formatValue("Rent", { kind: "label" }, L)).toBe("Rent");
    expect(formatValue(7, { kind: "label" }, L)).toBe("7");
  });
});

describe("a minus, in every kind and locale", () => {
  const locales = ["en-GB", "de", "fr", "tr", "sv", "ja", "ar-EG", "he", "fa"];
  it.each(locales)("%s: U+2212 once, never a hyphen, signed or not", (locale) => {
    for (const format of [eur, count, percent, { kind: "rate" } as const, { ...eur, notation: "compact" } as const, { ...count, notation: "short" } as const]) {
      for (const signed of [false, true]) {
        const text = formatValue(-1234567, { ...format, signed }, locale);
        expect(text.split(MINUS)).toHaveLength(2);
        expect(text).not.toContain("-");
      }
    }
  });
  it.each([["en-GB", "12.5%", "+12.5%"], ["de", "12,5 %", "+12,5 %"], ["tr", "%12,5", "+%12,5"], ["fr", "12,5 %", "+12,5 %"]])("percent as %s writes it", (locale, unsigned, signed) => {
    expect(plain(formatValue(12.5, percent, locale))).toBe(unsigned);
    expect(plain(formatValue(12.5, { ...percent, signed: true }, locale))).toBe(signed);
  });
  it.each([
    ["en-GB", "€1,234.50", "1,234.5", "1.0845", "2 Mar 2026, 14:05"],
    ["de", "1.234,50 €", "1.234,5", "1,0845", "2. März 2026, 14:05"],
    ["fr", "1 234,50 €", "1 234,5", "1,0845", "2 mars 2026, 14:05"],
    ["sv", "1 234,50 €", "1 234,5", "1,0845", "2 mars 2026 14:05"],
    ["ja", "€1,234.50", "1,234.5", "1.0845", "2026年3月2日 14:05"],
  ])("money, a count, a rate and a time in %s", (locale, money, n, rate, at) => {
    const all = [formatValue(123450, eur, locale), formatValue(1234.5, count, locale), formatValue(1.0845, { kind: "rate" }, locale), formatValue("2026-03-02T14:05Z", { kind: "time" }, locale)];
    expect(all.map(plain)).toEqual([money, n, rate, at]);
  });
  it("signs a change with + or \u2212, and zero with neither", () => {
    const s: ValueFormat = { ...eur, signed: true };
    expect(formatValue(500, s, L)).toBe("+€5.00");
    expect(formatValue(-500, s, L)).toBe(`${MINUS}€5.00`);
    expect(formatValue(0, s, L)).toBe("€0.00");
  });
  it("what rounds to zero is zero", () => {
    expect(formatValue(-0.04, percent, L)).toBe("0.0%");
    expect(formatValue(-0.4, eur, L)).toBe("€0.00");
    expect(formatValue(-0, count, L)).toBe("0");
    expect(formatValue(0.00004, { kind: "rate", signed: true }, L)).toBe("0.0000");
    expect(formatValue(-0.00005, { kind: "rate" }, L)).toBe(`${MINUS}0.0001`);
    expect(formatValue(-49, { ...eur, decimals: 0 }, L)).toBe("€0");
  });
});

describe("shortened amounts", () => {
  const short = (value: number, more: Partial<ValueFormat> = {}, formats?: Parameters<typeof formatValue>[2]) =>
    formatValue(value, { kind: "count", notation: "short", ...more }, formats ?? L);
  it("k has no places, m and bn have two", () => {
    expect(short(250_000)).toBe("250k");
    expect(short(5_000_000, { signed: true })).toBe("+5.00m");
    expect(short(-250_000, { signed: true })).toBe(`${MINUS}250k`);
    expect(short(120_000_000_000, { kind: "money", currency: "EUR" })).toBe("€1.20bn");
    expect(short(1_234_000_000_000)).toBe("1,234.00bn");
  });
  it("takes the next unit when it rounds up to a thousand", () => {
    expect(short(999_499)).toBe("999k");
    expect(short(999_500)).toBe("1.00m");
    expect(short(999_999)).toBe("1.00m");
    expect(short(999_994_999)).toBe("999.99m");
    expect(short(999_995_000)).toBe("1.00bn");
    expect(short(999.9996)).toBe("1k");
  });
  it("below a thousand nothing is shortened", () => {
    expect(short(950)).toBe("950");
    expect(short(0)).toBe("0");
    expect(short(95_050, { kind: "money", currency: "EUR" })).toBe("€950.50");
  });
  it("takes the places it is given", () => {
    expect(short(1_250_000, { decimals: 1 })).toBe("1.3m");
    expect(short(1_500_000, { decimals: [0, 2] })).toBe("1.5m");
  });
  it("puts the unit after the number, wherever the currency stands", () => {
    expect(plain(formatValue(120_000_000, { ...eur, notation: "short" }, "de"))).toBe("1,20m €");
  });
  it("takes the provider's units, one or all", () => {
    expect(short(2_000_000, {}, { locale: L, shortUnits: { million: "M" } })).toBe("2.00M");
    expect(short(2_000, {}, { locale: L, shortUnits: { million: "M" } })).toBe("2k");
  });
  it("compact is the locale's own", () => {
    expect(formatValue(130_000_000, { ...eur, notation: "compact" }, L)).toBe("€1.3m");
    expect(plain(formatValue(130_000_000, { ...eur, notation: "compact" }, "de"))).toBe("1,3 Mio. €");
  });
  it("compact leaves a small amount its own places, wherever the locale starts to shorten", () => {
    const compact = (value: number, format: ValueFormat, locale = L) => plain(formatValue(value, { ...format, notation: "compact" }, locale));
    expect(compact(50, eur)).toBe("€0.50");
    expect(compact(-1234, eur)).toBe(`${MINUS}€12.34`);
    expect(compact(99_999, eur)).toBe("€1k");
    expect(compact(123_456, eur)).toBe("€1.2k");
    expect(compact(123_456, eur, "de")).toBe("1234,56 €");
    expect(compact(1.0845, { kind: "rate" })).toBe("1.0845");
    expect(compact(12.5, percent)).toBe("12.5%");
    expect(compact(50, { ...eur, decimals: 0 })).toBe("€1");
  });
});

describe("no value", () => {
  it("is an em dash when missing and an en dash when it cannot be read", () => {
    for (const kind of ["label", "time", "money", "count", "rate", "percent"] as const) {
      const format: ValueFormat = { kind, currency: "EUR" };
      expect(formatValue(null, format, L)).toBe("—");
      expect(formatValue(undefined, format, L)).toBe("—");
      expect(formatValue(NaN, format, L)).toBe("–");
      expect(formatValue(Infinity, format, L)).toBe("–");
    }
    for (const text of ["n/a", "", "0x10", "Infinity", "1,5"]) expect(formatValue(text, count, L)).toBe("–");
    expect(formatValue("soon", { kind: "time" }, L)).toBe("–");
  });
  it("a number in a string is that number", () => {
    expect(formatValue("1.0845", { kind: "rate" }, L)).toBe("1.0845");
    expect(formatValue("-2.5e3", count, L)).toBe(`${MINUS}2,500`);
  });
});

describe("the app's formats", () => {
  it("own field, then the app's, then Psi's", () => {
    const formats = { locale: L, rate: { decimals: 5 }, money: { decimals: 0 } };
    expect(formatValue(1.08, { kind: "rate" }, formats)).toBe("1.08000");
    expect(formatValue(1.08, { kind: "rate", decimals: 2 }, formats)).toBe("1.08");
    expect(formatValue(1.08, { kind: "rate", decimals: undefined }, formats)).toBe("1.08000");
    expect(formatValue(123450, eur, formats)).toBe("€1,235");
  });
  it("the app's places belong to its notation: whole euros do not make €1bn of 1.2", () => {
    const formats = { locale: L, money: { decimals: 0 } };
    expect(formatValue(120_000_000_000, { ...eur, notation: "short" }, formats)).toBe("€1.20bn");
    expect(formatValue(120_000_000_000, eur, { locale: L, money: { notation: "short", decimals: 0 } })).toBe("€1bn");
  });
});

describe("showTimeZone (D224)", () => {
  const at = (value: string | number | null, format: Partial<ValueFormat> = {}, formats: Parameters<typeof formatValue>[2] = L) =>
    plain(formatValue(value, { kind: "time", grain: "minute", showTimeZone: true, ...format }, formats));
  const winter = "2026-01-05T14:05Z";
  it("names the zone that places the time: the format's, then the app's, then UTC", () => {
    expect(at(winter, { timeZone: "Europe/London" }, { locale: L, timeZone: "Asia/Tokyo" })).toBe("5 Jan 2026, 14:05 GMT");
    expect(at(winter, {}, { locale: L, timeZone: "Asia/Tokyo" })).toBe("5 Jan 2026, 23:05 GMT+9");
    expect(at(winter)).toBe("5 Jan 2026, 14:05 UTC");
  });
  it("follows the clock on the two nights it changes", () => {
    const london = { timeZone: "Europe/London" };
    // Autumn: 01:30 comes twice. Spring: 01:00 to 02:00 does not come.
    expect([0, 1].map((h) => at(Date.UTC(2026, 9, 25, h, 30), london))).toEqual(["25 Oct 2026, 01:30 BST", "25 Oct 2026, 01:30 GMT"]);
    expect([0, 1].map((h) => at(Date.UTC(2026, 2, 29, h, 30), london))).toEqual(["29 Mar 2026, 00:30 GMT", "29 Mar 2026, 02:30 BST"]);
  });
  it("is after the time in every language, with a true minus", () => {
    expect(at(winter, { timeZone: "America/New_York" })).toBe(`5 Jan 2026, 09:05 GMT${MINUS}5`);
    expect(at(winter, { timeZone: "Asia/Shanghai" }, "zh-CN")).toMatch(/22:05 GMT\+8$/);
  });
  it("is left out where there is no zone to name, or nobody asked", () => {
    expect(at("2026-01-05T14:05", { timeZone: "Europe/London" })).toBe("5 Jan 2026, 14:05");
    expect(at(winter, { grain: "day" })).toBe("5 Jan 2026");
    expect(at("2026-01-05", { grain: undefined })).toBe("5 Jan 2026");
    expect(at(null)).toBe("—");
    expect(at("soon")).toBe("–");
    expect(at(winter, { showTimeZone: undefined })).toBe("5 Jan 2026, 14:05");
    expect(formatValue(12, { kind: "count", showTimeZone: true }, L)).toBe("12");
  });
});

describe("the formatters are kept", () => {
  it("builds one for a hundred cells, and never holds more than 500", () => {
    const built = vi.spyOn(Intl, "NumberFormat");
    const format: ValueFormat = { kind: "rate", decimals: 7 };
    for (let i = 0; i < 100; i++) formatValue(i, format, "en-AU");
    expect(built).toHaveBeenCalledTimes(1);
    built.mockRestore();
    for (let i = 0; i < 600; i++) formatValue(1, count, `en-x-l${i}`);
    expect(cachedFormatters()).toBeLessThanOrEqual(500);
  });
});

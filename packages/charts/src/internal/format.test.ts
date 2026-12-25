import { describe, expect, it } from "vitest";
import { formatAxisLabel, formatCell } from "./format";
import type { Column } from "../types";

const eur: Column = { key: "amount", kind: "money", currency: "EUR" };
const jpy: Column = { key: "amount", kind: "money", currency: "JPY" };
const L = "en-GB";

describe("formatCell", () => {
  it("formats money from minor units with the currency's exponent", () => {
    expect(formatCell(123450, eur, L)).toBe("€1,234.50");
    expect(formatCell(1234, jpy, L)).toBe("JP¥1,234");
  });
  it("throws for money without a currency, naming the column", () => {
    expect(() => formatCell(1, { key: "spend", kind: "money" }, L)).toThrow(/spend/);
  });
  it("signs a signed column with + and U+2212, and zero with neither", () => {
    const s: Column = { ...eur, signed: true };
    expect(formatCell(500, s, L)).toBe("+€5.00");
    expect(formatCell(-500, s, L)).toBe("−€5.00");
    expect(formatCell(0, s, L)).toBe("€0.00");
  });
  it("formats percent as points with one decimal, unsigned unless signed", () => {
    expect(formatCell(12.46, { key: "p", kind: "percent" }, L)).toBe("12.5%");
    expect(formatCell(-3, { key: "p", kind: "percent", signed: true }, L)).toBe("−3.0%");
    expect(formatCell(0.04, { key: "p", kind: "percent", signed: true }, L)).toBe("0.0%");
  });
  it("shows a value that rounds to zero as zero, never \"-0\"", () => {
    expect(formatCell(-0.04, { key: "p", kind: "percent" }, L)).toBe("0.0%");
    expect(formatCell(-0.4, eur, L)).toBe("€0.00");
    expect(formatCell(-0, { key: "n", kind: "count" }, L)).toBe("0");
    expect(formatCell(-0.06, { key: "p", kind: "percent" }, L)).toMatch(/0\.1%$/);
  });
  it("formats counts, labels and missing values", () => {
    expect(formatCell(12345, { key: "n", kind: "count" }, L)).toBe("12,345");
    expect(formatCell("Rent", { key: "c", kind: "label" }, L)).toBe("Rent");
    expect(formatCell(null, eur, L)).toBe("—");
  });
  it("formats time in UTC for every grain, inferring it when left out", () => {
    expect(formatCell("2026-03", { key: "m", kind: "time" }, L)).toBe("Mar 2026");
    expect(formatCell("2026-03-02", { key: "d", kind: "time", grain: "day" }, L)).toBe("2 Mar 2026");
    expect(formatCell("2026-03-02", { key: "w", kind: "time", grain: "week" }, L)).toBe("2 Mar 2026");
    expect(formatCell("2026", { key: "y", kind: "time" }, L)).toBe("2026");
  });
});

describe("axis labels and ticks", () => {
  it("shortens time on the axis", () => {
    expect(formatAxisLabel("2026-03", { key: "m", kind: "time" }, L)).toBe("Mar");
    expect(formatAxisLabel("2026-03-02", { key: "d", kind: "time", grain: "day" }, L)).toBe("2 Mar");
  });
  it("writes what is not a time as in a cell", () => {
    expect(formatAxisLabel("Rent", { key: "c", kind: "label" }, L)).toBe("Rent");
    expect(formatAxisLabel("soon", { key: "m", kind: "time" }, L)).toBe("–");
    expect(formatAxisLabel(null, { key: "m", kind: "time" }, L)).toBe("—");
  });
});

it("takes the provider's settings in place of a locale (D187)", () => {
  const formats = { locale: L, rate: { decimals: 5 }, timeZone: "Asia/Tokyo" };
  expect(formatCell(1.08, { key: "r", kind: "rate" }, formats)).toBe("1.08000");
  expect(formatCell("2026-03-02T14:05Z", { key: "t", kind: "time" }, formats)).toBe("2 Mar 2026, 23:05");
  expect(formatCell(NaN, eur, formats)).toBe("–");
});

describe("showTimeZone (D214)", () => {
  const at = (cell: string | number | null, column: Partial<Column> = {}, formats: Parameters<typeof formatCell>[2] = "en-GB") =>
    formatCell(cell, { key: "t", kind: "time", grain: "minute", showTimeZone: true, ...column }, formats).replace(/\s/g, " ");
  const winter = "2026-01-05T14:05Z";
  const summer = "2026-07-06T14:05Z";
  it("names the zone that places the time: the column's, then the provider's, then UTC", () => {
    expect(at(winter, { timeZone: "Europe/London" }, { locale: "en-GB", timeZone: "Asia/Tokyo" })).toBe("5 Jan 2026, 14:05 GMT");
    expect(at(winter, {}, { locale: "en-GB", timeZone: "Asia/Tokyo" })).toBe("5 Jan 2026, 23:05 GMT+9");
    expect(at(winter)).toBe("5 Jan 2026, 14:05 UTC");
  });
  it("follows the clock, so the two hours of an autumn night differ", () => {
    expect(at(summer, { timeZone: "Europe/London" })).toBe("6 Jul 2026, 15:05 BST");
    expect([0, 1].map((h) => at(Date.UTC(2026, 9, 25, h, 30), { timeZone: "Europe/London" }))).toEqual(["25 Oct 2026, 01:30 BST", "25 Oct 2026, 01:30 GMT"]);
  });
  it("is in the reader's language, after the time, with a true minus", () => {
    expect(at(winter, { timeZone: "Europe/Berlin" }, "de")).toBe("5. Jan. 2026, 15:05 MEZ");
    expect(at(winter, { timeZone: "America/New_York" })).toBe("5 Jan 2026, 09:05 GMT\u22125");
    expect(at(winter, { timeZone: "Asia/Shanghai" }, "zh-CN")).toMatch(/22:05 GMT\+8$/);
  });
  it("is left out where there is no zone to name, or nobody asked", () => {
    expect(at("2026-01-05T14:05")).toBe("5 Jan 2026, 14:05");
    expect(at(winter, { grain: "day" })).toBe("5 Jan 2026");
    expect(at("2026-01-05", { grain: undefined })).toBe("5 Jan 2026");
    expect(at(null)).toBe("—");
    expect(at("soon")).toBe("–");
    expect(at(winter, { showTimeZone: undefined })).toBe("5 Jan 2026, 14:05");
  });
});

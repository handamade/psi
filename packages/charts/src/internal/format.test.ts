import { describe, expect, it } from "vitest";
import { axisTicks, formatAxisLabel, formatCell, formatTick, moneyUnit } from "./format";
import type { Column } from "../types";

const eur: Column = { key: "amount", kind: "money", currency: "EUR" };
const jpy: Column = { key: "amount", kind: "money", currency: "JPY" };
const L = "en-GB";

describe("formatCell", () => {
  it("formats money from minor units with the currency's exponent", () => {
    expect(formatCell(123450, eur, L)).toBe("€1,234.50");
    expect(formatCell(1234, jpy, L)).toBe("JP¥1,234");
    expect(moneyUnit(eur, L)).toBe(100);
    expect(moneyUnit(jpy, L)).toBe(1);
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
  it("writes money ticks in whole units, compact once the axis reaches 10,000", () => {
    expect(formatTick(90000, eur, 100000, L)).toBe("€900");
    expect(formatTick(1200000, eur, 1500000, L)).toBe("€12k");
    expect(formatTick(25000, { key: "n", kind: "count" }, 30000, L)).toBe("25k");
  });
  it("keeps money ticks on whole major units", () => {
    expect(axisTicks([0, 1000], [0, 250, 500, 750, 1000], eur, L)).toEqual([0, 500, 1000]);
    expect(axisTicks([0, 300], [0, 50, 100, 150, 200, 250, 300], eur, L)).toEqual([0, 100, 200, 300]);
    expect(axisTicks([0, 10], [0, 5, 10], { key: "n", kind: "count" }, L)).toEqual([0, 5, 10]);
  });
  it("keeps count ticks whole", () => {
    expect(axisTicks([0, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3], { key: "n", kind: "count" }, L)).toEqual([0, 1, 2, 3]);
  });
  it("writes percent ticks without a forced decimal", () => {
    const p: Column = { key: "p", kind: "percent" };
    expect(formatTick(20, p, 40, L)).toBe("20%");
    expect(formatTick(12.5, p, 40, L)).toBe("12.5%");
  });
  it("never repeats a fallback tick", () => {
    expect(axisTicks([0, 40], [0, 10, 20, 30, 40], eur, L)).toEqual([0]);
  });
});

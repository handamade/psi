import { describe, expect, it } from "vitest";
import { buildSeries, readoutText, slotName } from "./series";
import type { TypedTable } from "../types";

const money = (key: string) => ({ key, kind: "money" as const, currency: "EUR" });
const data: TypedTable = {
  columns: [{ key: "month", kind: "time" }, ...["a", "b", "c", "d", "e", "f", "g", "rest", "prev"].map(money)],
  rows: [],
};
const opts = { allowCompare: true, compareRule: "needs one series" };

describe("buildSeries", () => {
  it("gives series 1 to 6 their slots and shapes, in order", () => {
    const { specs, warnings } = buildSeries(data, { ...opts, series: ["a", "b"], labels: { a: "Rent" } });
    expect(specs.map((s) => [s.key, s.label, s.slot, s.shape, s.hollow])).toEqual([
      ["a", "Rent", 1, "circle", false],
      ["b", "B", 2, "square", false],
    ]);
    expect(warnings).toEqual([]);
  });
  it("draws a seventh series muted and warns, naming it", () => {
    const { specs, warnings } = buildSeries(data, { ...opts, series: ["a", "b", "c", "d", "e", "f", "g"] });
    expect(specs[6]).toMatchObject({ key: "g", slot: "muted", hollow: true });
    expect(specs[5]).toMatchObject({ slot: 6, shape: "ring", hollow: true });
    expect(warnings[0]).toMatch(/"g"/);
    expect(warnings[0]).toMatch(/other/);
  });
  it("adds Other last, muted, labelled Other", () => {
    const { specs } = buildSeries(data, { ...opts, series: ["a"], other: "rest" });
    expect(specs[1]).toMatchObject({ key: "rest", label: "Other", slot: "muted", kind: "other" });
  });
  it("keeps compare with one series and drops it with two, warning", () => {
    expect(buildSeries(data, { ...opts, series: ["a"], compare: "prev" }).specs[1]).toMatchObject({ kind: "compare", slot: "muted" });
    const two = buildSeries(data, { ...opts, series: ["a", "b"], compare: "prev" });
    expect(two.specs.map((s) => s.key)).toEqual(["a", "b"]);
    expect(two.warnings[0]).toMatch(/needs one series/);
  });
  it("drops compare where the chart cannot draw it", () => {
    const r = buildSeries(data, { series: ["a"], compare: "prev", allowCompare: false, compareRule: "not in a stacked chart" });
    expect(r.specs).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/not in a stacked chart/);
  });
  it("throws with no series", () => {
    expect(() => buildSeries(data, { ...opts, series: [] })).toThrow(/at least one/);
  });
});

describe("readoutText and slotName", () => {
  it("reads a category and its values, then the total", () => {
    expect(readoutText("Mar 2026", [{ label: "Rent", value: "€900.00" }, { label: "Food", value: "€340.00" }], { label: "total", value: "€1,240.00" }))
      .toBe("Mar 2026: Rent €900.00, Food €340.00, total €1,240.00");
  });
  it("names slot classes", () => {
    expect(slotName(3)).toBe("s3");
    expect(slotName("muted")).toBe("muted");
  });
});

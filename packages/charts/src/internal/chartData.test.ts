import { scaleLinear } from "@visx/scale";
import { describe, expect, it } from "vitest";
import type { Column } from "../types";
import { tableKeys, valueAxis, valueDomain } from "./chartData";

const eur: Column = { key: "v", kind: "money", currency: "EUR" };
const count: Column = { key: "v", kind: "count" };
const jpy: Column = { key: "v", kind: "money", currency: "JPY" };

/** The ticks a chart draws for these values: the same scale BarChart and LineChart build. */
function drawn(values: number[], col: Column) {
  const domain = valueDomain(values, col, "en");
  const scale = scaleLinear<number>({ domain, range: [200, 0], nice: true });
  return { domain: scale.domain() as [number, number], ticks: valueAxis(scale, col, "en").ticks };
}

describe("valueDomain", () => {
  it("includes zero on both sides", () => {
    expect(valueDomain([5, 9], count, "en")).toEqual([0, 9]);
    expect(valueDomain([-4, 9], count, "en")).toEqual([-4, 9]);
    expect(valueDomain([-4, -2], count, "en")).toEqual([-4, 0]);
  });
  it("gives a flat or all-zero domain one unit of height", () => {
    expect(valueDomain([], count, "en")).toEqual([0, 1]);
    expect(valueDomain([0, 0], count, "en")).toEqual([0, 1]);
    expect(valueDomain([0], eur, "en")).toEqual([0, 100]);
  });
  it("reaches at least one whole unit each side of zero for money and count, from the currency's own digits", () => {
    expect(valueDomain([0, 80], eur, "en")).toEqual([0, 100]);
    expect(valueDomain([-30, 80], eur, "en")).toEqual([-100, 100]);
    expect(valueDomain([-30], eur, "en")).toEqual([-100, 0]);
    expect(valueDomain([0, 80], jpy, "en")).toEqual([0, 80]);
    expect(valueDomain([0.4], count, "en")).toEqual([0, 1]);
    expect(valueDomain([0.4], { key: "v", kind: "percent" }, "en")).toEqual([0, 0.4]);
  });
  it("keeps every tick inside the drawn domain", () => {
    for (const [values, col] of [
      [[0, 80], eur],
      [[-30, 80], eur],
      [[12, 47], eur],
      [[0, 80], jpy],
      [[0, 3], jpy],
      [[-2, 5], count],
    ] as [number[], Column][]) {
      const { domain, ticks } = drawn(values, col);
      expect(ticks.length, `${col.currency ?? col.kind} ${values}`).toBeGreaterThanOrEqual(2);
      for (const t of ticks) {
        expect(t, `${col.currency ?? col.kind} ${values}`).toBeGreaterThanOrEqual(domain[0]);
        expect(t, `${col.currency ?? col.kind} ${values}`).toBeLessThanOrEqual(domain[1]);
      }
    }
  });
});

describe("valueAxis", () => {
  it("reads ticks and the widest absolute value off the scale", () => {
    const scale = { domain: () => [-10, 40], ticks: (n: number) => (n === 4 ? [0, 20, 40] : []) };
    const axis = valueAxis(scale, count, "en");
    expect(axis.domainMax).toBe(40);
    expect(axis.ticks).toContain(0);
  });
});

describe("tableKeys", () => {
  it("lists the category, series, other and compare", () => {
    expect(tableKeys({ x: "m", series: ["a", "b"], other: "o", compare: "c" })).toEqual(["m", "a", "b", "o", "c"]);
    expect(tableKeys({ x: "m", series: ["a"] })).toEqual(["m", "a"]);
  });
});

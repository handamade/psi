import { describe, expect, it } from "vitest";
import type { Column } from "../types";
import { tableKeys, valueAxis, valueDomain } from "./chartData";

const eur: Column = { key: "v", kind: "money", currency: "EUR" };
const count: Column = { key: "v", kind: "count" };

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

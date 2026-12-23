import { scaleLinear } from "@visx/scale";
import { describe, expect, it } from "vitest";
import type { Column } from "../types";
import { axisTicks, fittedColumn, unitOf, valueAxis, valueDomain } from "./valueAxis";

const L = "en-GB";
const eur: Column = { key: "v", kind: "money", currency: "EUR" };
const count: Column = { key: "v", kind: "count" };
const jpy: Column = { key: "v", kind: "money", currency: "JPY" };
const percent: Column = { key: "v", kind: "percent" };
const rate: Column = { key: "v", kind: "rate", decimals: 5 };

/** The labels a chart draws for these values. */
function written(values: number[], col: Column, fitted = false, formats: Parameters<typeof valueAxis>[2] = L) {
  const scale = scaleLinear<number>({ domain: valueDomain(values, col, formats, fitted), range: [200, 0], nice: true });
  const axis = valueAxis(scale, col, formats, fitted);
  return axis.ticks.map(axis.label);
}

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
  it("reads its ticks off the scale", () => {
    const scale = { domain: () => [-10, 40], ticks: (n: number) => (n === 4 ? [0, 20, 40] : []) };
    const axis = valueAxis(scale, count, "en");
    expect(axis.ticks).toEqual([0, 20, 40]);
    expect(axis.ticks.map(axis.label)).toEqual(["0", "20", "40"]);
  });
});


describe("ticks from zero", () => {
  it("money and counts are in whole units, shortened once the axis reaches 10,000", () => {
    expect(written([90000], eur)).toEqual(["€0", "€200", "€400", "€600", "€800"]);
    expect(written([800_000], eur)).toEqual(["€0", "€2,000", "€4,000", "€6,000", "€8,000"]);
    expect(written([999_900], eur)).toEqual(["€0", "€2k", "€4k", "€6k", "€8k", "€10k"]);
    expect(written([1_500_000], eur)).toEqual(["€0", "€5k", "€10k", "€15k"]);
    expect(written([9999], count)[1]).toBe("2k");
    expect(written([8000], count)[1]).toBe("2,000");
    expect(written([25000], count)).toEqual(["0", "5k", "10k", "15k", "20k", "25k"]);
  });
  it("yen have no smaller unit: 1,234 is itself", () => {
    expect(unitOf(jpy)).toBe(1);
    expect(unitOf(eur)).toBe(100);
    expect(written([1200], jpy)).toEqual(["JP¥0", "JP¥200", "JP¥400", "JP¥600", "JP¥800", "JP¥1,000", "JP¥1,200"]);
    expect(written([0, 3], jpy)).toEqual(["JP¥0", "JP¥1", "JP¥2", "JP¥3"]);
  });
  it("keeps to whole units, and never repeats a fallback", () => {
    expect(axisTicks([0, 1000], [0, 250, 500, 750, 1000], eur, L)).toEqual([0, 500, 1000]);
    expect(axisTicks([0, 3], [0, 0.5, 1, 1.5, 2, 2.5, 3], count, L)).toEqual([0, 1, 2, 3]);
    expect(axisTicks([0, 40], [0, 10, 20, 30, 40], eur, L)).toEqual([0]);
  });
  it("a percent has no forced decimal, and no two ticks read the same (D187)", () => {
    expect(written([40], percent)).toEqual(["0%", "10%", "20%", "30%", "40%"]);
    expect(written([2], percent)).toEqual(["0%", "0.5%", "1%", "1.5%", "2%"]);
    expect(new Set(written([0.2], percent)).size).toBe(written([0.2], percent).length);
    expect(new Set(written([0.03], percent)).size).toBe(written([0.03], percent).length);
  });
  it("takes a column's own shorthand (D187)", () => {
    expect(written([1_500_000], { ...count, notation: "short" })).toEqual(["0", "500k", "1m", "1.5m"]);
    expect(written([1500], { ...count, notation: "short" })).toEqual(["0", "500", "1k", "1.5k"]);
    expect(written([1_500_000], count, false, { locale: L, count: { notation: "short" }, shortUnits: { million: "M" } })[2]).toBe("1M");
  });
  it("is never signed, and a minus is U+2212", () => {
    expect(written([-200, 200], { ...count, signed: true })).toEqual(["\u2212200", "\u2212100", "0", "100", "200"]);
  });
});

describe("fitted to the data (D187)", () => {
  it("runs from the lowest to the highest, on round ticks", () => {
    expect(valueDomain([1.0842, 1.0853], rate, L, true)).toEqual([1.0842, 1.0853]);
    expect(written([1.08412, 1.08533], rate, true)).toEqual(["1.0842", "1.0844", "1.0846", "1.0848", "1.0850", "1.0852", "1.0854"]);
    expect(written([151.2, 152.9], { ...rate, decimals: 3 }, true)).toEqual(["151.5", "152.0", "152.5", "153.0"]);
  });
  it("a flat line sits in the middle, with a scale", () => {
    for (const col of [rate, eur, count, percent]) {
      const [lo, hi] = valueDomain([500, 500], col, L, true);
      expect((lo + hi) / 2).toBeCloseTo(500);
      expect(written([500, 500], col, true).length).toBeGreaterThanOrEqual(2);
    }
    expect(valueDomain([0, 0], eur, L, true)).toEqual([-100, 100]);
  });
  it("money over a narrow span shows its cents, and is not shortened when that would round", () => {
    expect(written([67432, 67440], eur, true)).toEqual(["€674.32", "€674.34", "€674.36", "€674.38", "€674.40"]);
    expect(written([6743250, 6745110], eur, true)).toEqual(["€67,435", "€67,440", "€67,445", "€67,450"]);
    expect(written([6500000, 7100000], eur, true)).toEqual(["€66k", "€68k", "€70k"]);
  });
  it("never goes finer than its cells, and never repeats", () => {
    for (const [values, col] of [[[1.08451, 1.08452], rate], [[3, 4], count], [[12, 12.1], percent], [[150, 151], eur]] as [number[], Column][]) {
      const labels = written(values, col, true);
      expect(labels.length).toBeGreaterThanOrEqual(2);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });
  it("no values: a scale all the same", () => {
    expect(valueDomain([], rate, L, true)).toEqual([0, 1]);
  });
});

it("asks for room beside the plot for wide labels", () => {
  const room = (values: number[], col: Column, fitted = false) => valueAxis(scaleLinear<number>({ domain: valueDomain(values, col, L, fitted), range: [200, 0], nice: true }), col, L, fitted).room;
  expect(room([90000], eur)).toBeLessThanOrEqual(56);
  expect(room([-300000, 100000], eur)).toBeLessThanOrEqual(60);
  expect(room([6743250, 6743290], eur, true)).toBeGreaterThan(56);
});

describe("very small and very large values (D187)", () => {
  it("a rate far below one keeps ticks that can be told apart", () => {
    expect(written([2.1e-7, 2.9e-7], { ...rate, decimals: 9 }, true)).toEqual(["0.00000022", "0.00000024", "0.00000026", "0.00000028"]);
  });
  it("a count whose shortened ticks would read the same is written in full", () => {
    const text = written([1e12, 1e12 + 5], count, true);
    expect(new Set(text).size).toBe(text.length);
  });
  it("fits a count that is not whole, and keeps whole ticks for one that is", () => {
    const rating = [4.21, 4.35, 4.62, 4.78];
    expect(written(rating, fittedColumn(rating, count, L), true)).toEqual(["4.2", "4.4", "4.6", "4.8"]);
    expect(fittedColumn([3, 4, 5], count, L)).toBe(count);
    expect(fittedColumn(rating, { ...count, decimals: 0 }, L).decimals).toBe(0);
    expect(fittedColumn(rating, count, { count: { decimals: 1 } })).toBe(count);
  });
});

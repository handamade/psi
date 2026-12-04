import { describe, expect, it } from "vitest";
import {
  CHART_HUES,
  CHART_LEVELS,
  CHART_DELTA_E_FLOOR,
  ChartSeriesError,
  closestPair,
  deltaE,
  solveChartSeries,
} from "../src/generate/chart-series.js";
import { contrastOf } from "../src/generate/solve.js";

const LIGHT = { surfaces: ["#eceff2", "#f6f9fc"], direction: "darker" } as const;
const DARK = { surfaces: ["#080c0f", "#11171d"], direction: "lighter" } as const;

describe("chart series solve (D162)", () => {
  it("uses six fixed hues and three contrast levels", () => {
    expect(CHART_HUES).toEqual([260, 25, 155, 75, 300, 200]);
    expect(CHART_LEVELS).toEqual([3, 4.5, 7]);
  });

  it("measures ΔE as OKLab distance × 100", () => {
    expect(deltaE("#000000", "#ffffff")).toBeCloseTo(100, 0);
    expect(deltaE("#2a78d6", "#2a78d6")).toBe(0);
  });

  it("finds the closest pair across the four views", () => {
    const p = closestPair(["#ff0000", "#00ff00", "#0000ff", "#ff0001"]);
    expect([p.a, p.b]).toEqual([1, 4]);
    expect(p.deltaE).toBeLessThan(1);
  });

  it("solves the light series the spec records", () => {
    const s = solveChartSeries(LIGHT);
    expect(s.hexes).toEqual(["#395078", "#75423e", "#639474", "#86673c", "#9282b2", "#2e777b"]);
    expect(s.chroma).toBeCloseTo(0.072, 3);
    expect(s.worst.deltaE).toBeGreaterThanOrEqual(7);
    expect(s.series.map((x) => x.h)).toEqual([...CHART_HUES]);
  });

  it("solves the dark series the spec records", () => {
    const s = solveChartSeries(DARK);
    expect(s.hexes).toEqual(["#6280b1", "#af6e69", "#74ae88", "#805d27", "#ac98d1", "#006f73"]);
    expect(s.chroma).toBeCloseTo(0.083, 3);
    expect(s.worst.deltaE).toBeGreaterThanOrEqual(7);
  });

  it("gives the same answer twice", () => {
    expect(solveChartSeries(LIGHT)).toEqual(solveChartSeries(LIGHT));
  });

  it("returns its best solve with the closest pair when that is under the ΔE floor, for the caller to judge", () => {
    // A plain white page with a #e5e7eb Panel: ΔE 6.9 under tritanopia.
    const s = solveChartSeries({ surfaces: ["#ffffff", "#e5e7eb"], direction: "darker" });
    expect(s.hexes).toHaveLength(6);
    expect(s.worst.view).toBe("tritanopia");
    expect(s.worst.deltaE).toBeLessThan(CHART_DELTA_E_FLOOR);
    expect(s.worst.deltaE).toBeGreaterThan(6);
  });

  it("refuses a canvas that leaves no solution, naming the hue and the level", () => {
    // A mid-grey canvas: no colour reaches 7:1 against it in either direction's half.
    expect(() => solveChartSeries({ surfaces: ["#777777"], direction: "darker" })).toThrow(ChartSeriesError);
    expect(() => solveChartSeries({ surfaces: ["#777777"], direction: "darker" })).toThrow(/hue \d+ .*7:1/);
  });

  it("holds every series to 3:1 on every surface after rounding, nudging where it must", () => {
    // The last pair is the "forest" canvas: rounding alone leaves a series at 2.99:1 there.
    const cases = [LIGHT, DARK, { surfaces: ["#fafdfa", "#ffffff"], direction: "darker" } as const];
    for (const c of cases) {
      const { hexes } = solveChartSeries(c);
      for (const hex of hexes) {
        for (const surface of c.surfaces) expect(contrastOf(hex, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

import { CHART_HUES, CHART_LEVELS, closestPair, hexFor, solveChartSeries } from "@handamade/psi-tokens/generate";
import { describe, expect, it } from "vitest";
import { direction, surfaceHexes, token } from "../src/data/themes.js";
import { MAX_OPTIMISE, optimiseSteps } from "../src/colour/optimise.js";
import { lightnessFor } from "../src/colour/solve.js";
import { minPair, simulate, worstMatrix } from "../src/colour/vision.js";

const series = (theme: "light" | "dark") =>
  [1, 2, 3, 4, 5, 6].map((i) => token(theme, `dataSeries${i}`).hex);

describe("vision", () => {
  it("leaves colours alone under normal vision", () => {
    expect(simulate("#395078", "normal")).toBe("#395078");
  });

  it("agrees with the gate on the worst pair", () => {
    const hexes = series("light");
    const worst = closestPair(hexes).deltaE;
    const m = worstMatrix(hexes);
    const minOfMatrix = Math.min(...m.flatMap((row) => row.filter(Number.isFinite)));
    expect(minOfMatrix).toBeCloseTo(worst, 6);
  });

  it("reports the closest pair per view, 1-based", () => {
    const p = minPair(series("light"), "tritanopia")!;
    expect(p.a).toBeGreaterThanOrEqual(1);
    expect(p.b).toBeGreaterThan(p.a);
    expect(minPair(["#000000"], "normal")).toBeNull();
  });
});

describe("optimiseSteps", () => {
  for (const theme of ["light", "dark"] as const) {
    it(`chooses the same levels as D162 on ${theme}`, () => {
      const surfaces = surfaceHexes(theme, "chart");
      const solved = solveChartSeries({ surfaces, direction: direction(theme) });
      const result = optimiseSteps(
        CHART_HUES.map((h) => ({ h, c: solved.chroma })), [...CHART_LEVELS], surfaces, direction(theme),
      );
      expect(result.targets).toEqual(solved.levels);
      // D162 measures worst on its rounded, nudged hexes; the lab measures the unrounded grid (light 0.02, dark 0.14 apart).
      expect(Math.abs(result.worst - solved.worst.deltaE)).toBeLessThan(0.2);
    });
  }

  it("scores the clamped colours the lab shows, not raw out-of-gamut OKLCH", () => {
    const surfaces = surfaceHexes("light", "chart");
    // Chroma 0.25 is far outside sRGB at most hues and levels here.
    const series = [155, 25, 260, 90].map((h) => ({ h, c: 0.25 }));
    const steps = [3, 4.5, 7];
    const { targets, worst } = optimiseSteps(series, steps, surfaces, "darker");
    const shown = series.map(({ h, c }, i) => hexFor(lightnessFor(c, h, surfaces, targets[i]!, "darker").l, c, h));
    expect(Math.abs(worst - closestPair(shown).deltaE)).toBeLessThan(1e-6);
  });

  it("refuses more than 8 series", () => {
    const nine = Array.from({ length: MAX_OPTIMISE + 1 }, (_, i) => ({ h: i * 40, c: 0.05 }));
    expect(() => optimiseSteps(nine, [3, 4.5, 7], surfaceHexes("light", "chart"), "darker"))
      .toThrow("Past 8 series, colour alone can't keep them apart: add labels or patterns.");
  });
});

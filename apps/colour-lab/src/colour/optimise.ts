import { closestPair, hexFor } from "@handamade/psi-tokens/generate";
import { clampChroma, filterDeficiencyDeuter, filterDeficiencyProt, filterDeficiencyTrit, oklab, type Oklab, type Oklch, type Rgb } from "culori";
import { lightnessFor } from "./solve.js";

export const MAX_OPTIMISE = 8;
// Same views, same severity, as D162's closestPair.
const SEE: Array<(c: Oklch) => Oklch | Rgb> = [
  (c) => c, filterDeficiencyProt(1), filterDeficiencyDeuter(1), filterDeficiencyTrit(1),
];

/** D162's search, for any hues: try every assignment of `steps` to the series,
 * keep the one whose worst pair is furthest apart. Ties go to the first in
 * enumeration order (series 1 is the least significant digit), as in D162. */
export function optimiseSteps(
  series: { h: number; c: number }[], steps: number[], surfaces: string[], direction: "darker" | "lighter",
): { targets: number[]; worst: number } {
  if (series.length > MAX_OPTIMISE) {
    throw new Error("Past 8 series, colour alone can't keep them apart: add labels or patterns.");
  }
  // Score what the lab shows: the colour sRGB clamps each cell to, not raw OKLCH that may lie outside it.
  // (Clamped, not 8-bit rounded: rounding would shift ties away from D162's choices. `worst` is on the shown hexes.)
  const lightness = series.map(({ h, c }) => steps.map((t) => lightnessFor(c, h, surfaces, t, direction).l));
  const grid: Oklch[][] = series.map(({ h, c }, i) =>
    steps.map((_, k) => clampChroma({ mode: "oklch", l: lightness[i]![k]!, c, h }, "oklch")),
  );
  const seen: Oklab[][][] = SEE.map((see) => grid.map((row) => row.map((o) => oklab(see(o))!)));
  let best = { score: -1, assignment: [] as number[] };
  const n = series.length;
  for (let k = 0; k < steps.length ** n; k++) {
    const assignment: number[] = [];
    let x = k;
    for (let i = 0; i < n; i++) { assignment.push(x % steps.length); x = Math.floor(x / steps.length); }
    let score = Infinity;
    scoring: for (const labs of seen) {
      for (let i = 0; i < n; i++) {
        const A = labs[i]![assignment[i]!]!;
        for (let j = i + 1; j < n; j++) {
          const B = labs[j]![assignment[j]!]!;
          const d = 100 * Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b);
          if (d < score) score = d;
          if (score <= best.score) break scoring;
        }
      }
    }
    if (score > best.score) best = { score, assignment };
  }
  const targets = best.assignment.map((a) => steps[a]!);
  const worst = closestPair(best.assignment.map((a, i) => hexFor(lightness[i]![a]!, series[i]!.c, series[i]!.h))).deltaE;
  return { targets, worst };
}

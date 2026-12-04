import { contrastOf } from "@handamade/psi-tokens/generate";
import { describe, expect, it } from "vitest";
import { direction, surfaceHexes, token } from "../src/data/themes.js";
import { logPos } from "../src/colour/scale.js";
import { maxChroma, resolveChroma, solveAt, solvePick, type SolveContext } from "../src/colour/solve.js";

const light: SolveContext = { surfaces: surfaceHexes("light", "bgPrimary"), direction: direction("light"), evenHues: [260, 25, 155, 75] };

describe("solve", () => {
  it("re-finds fgAccent from its hue, chroma and measured contrast", () => {
    const fg = token("light", "fgAccent");
    const target = Math.floor(contrastOf(fg.hex, token("light", "bgPrimary").hex) * 100) / 100;
    const s = solveAt(fg.oklch.c, fg.oklch.h!, target, light);
    expect(Math.abs(s.l - fg.oklch.l)).toBeLessThan(0.005);
    expect(s.state).toBe("ok");
  });

  it("marks a colour that only fits sRGB with less chroma as reduced", () => {
    const s = solveAt(0.15, 75, 11, light);
    expect(s.state).toBe("reduced");
    expect(s.contrast).toBeGreaterThanOrEqual(11);
  });

  it("marks a target no colour reaches as unreachable", () => {
    expect(solveAt(0, 250, 19, light).state).toBe("unreachable");
  });

  it("never reduces in max mode, and even is never above max", () => {
    for (const h of [25, 75, 155, 260]) {
      const max = resolveChroma("max", h, 4.5, light);
      expect(solvePick({ h, target: 4.5, chroma: "max" }, light).state).toBe("ok");
      expect(resolveChroma("even", h, 4.5, light)).toBeLessThanOrEqual(max + 1e-9);
    }
  });

  it("finds sRGB's chroma edge", () => {
    expect(maxChroma(0.5, 260)).toBeGreaterThan(0.15);
    expect(maxChroma(0.99, 260)).toBeLessThan(0.03);
  });

  it("places ratios on a log track, clamped", () => {
    expect(logPos(1.15, 1.15, 11)).toBe(0);
    expect(logPos(11, 1.15, 11)).toBe(1);
    expect(logPos(40, 1.15, 11)).toBe(1);
    expect(logPos(Math.sqrt(1.15 * 11), 1.15, 11)).toBeCloseTo(0.5, 6);
  });
});

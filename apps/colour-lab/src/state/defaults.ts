import { CHART_DELTA_E_FLOOR, CHART_HUES, solveChartSeries } from "@handamade/psi-tokens/generate";
import { direction, surfaceHexes } from "../data/themes.js";
import type { LabState, Pick, ThemeName } from "./types.js";

export const DEFAULT_STEPS = [1.15, 1.4, 1.8, 2.4, 3, 4.5, 6, 8, 11];
export const DEFAULT_OPTIMISE_STEPS = [3, 4.5, 7];

/** The theme's D162 series as recipes: CHART_HUES, each at the level D162 gave it, at its even chroma. */
export function psiSeriesPicks(theme: ThemeName): Pick[] {
  const solved = solveChartSeries({ surfaces: surfaceHexes(theme, "chart"), direction: direction(theme) });
  return CHART_HUES.map((h, i) => ({
    id: `psi-${i + 1}`, name: `series ${i + 1}`, h, target: solved.levels[i]!, chroma: solved.chroma,
  }));
}

export function defaultState(theme: ThemeName = "light"): LabState {
  return {
    v: 1, theme, surface: "chart", steps: [...DEFAULT_STEPS], chroma: "max", rowOrder: "hue",
    rows: [], picks: psiSeriesPicks(theme), optimiseSteps: [...DEFAULT_OPTIMISE_STEPS],
    threshold: CHART_DELTA_E_FLOOR,
  };
}

export { parsePrompt, fnv1a, seededRandom } from "./prompt.js";
export { buildBrandPalette, ACCENT_CHROMA } from "./palette.js";
export { describeBackground, type ContrastResult } from "../contrast-matrix.js";
export { hexFor, contrastOf, solveL, parseColor } from "./solve.js";
export { deriveTheme, contrastReport, ContrastSolveError, type DerivedTheme, type DerivedPair } from "./derive.js";
export { serializeCustomerTheme, serializeThemeScript } from "./serialize.js";
export {
  isBrandVector,
  CHROMA_WORDS,
  RADIUS_RUNGS,
  type BrandAnchors,
  type BrandTint,
  type BrandVector,
  type ChromaWord,
  type RadiusRung,
} from "./types.js";
export {
  solveChartSeries,
  closestPair,
  describeClosestPair,
  deltaE,
  ChartSeriesError,
  CHART_HUES,
  CHART_LEVELS,
  CHART_DELTA_E_FLOOR,
  CHART_SERIES_NAMES,
} from "./chart-series.js";

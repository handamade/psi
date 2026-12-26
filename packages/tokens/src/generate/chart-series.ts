/** D162 — six categorical chart series, solved per theme.
 *
 * Hues are fixed. Each series takes one of three WCAG 2 contrast levels against
 * the surfaces a chart sits on (the page and a Panel or Card), at one chroma
 * shared by all six. Which series takes which level is searched: the
 * assignment that keeps every pair furthest apart, with normal vision and with
 * three colour-vision deficiencies simulated, wins. Equal lightness would leave
 * hue alone to tell series apart, and hue is what those deficiencies take away.
 * See docs/superpowers/specs/2026-12-04-d162-chart-colours-design.md. */
import {
  clampChroma,
  displayable,
  filterDeficiencyDeuter,
  filterDeficiencyProt,
  filterDeficiencyTrit,
  formatHex,
  oklab,
  type Oklch,
  type Rgb,
} from "culori";
import { belowLimit } from "../contrast-matrix.js";
import { contrastOf, solveL } from "./solve.js";
import { resolve } from "../dsl/resolver.js";
import { ref, set, token } from "../dsl/builders.js";
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";

export const CHART_HUES = [260, 25, 155, 75, 300, 200] as const;
export const CHART_LEVELS = [3, 4.5, 7] as const;
export const CHART_DELTA_E_FLOOR = 7;
export const CHART_SERIES_NAMES = [
  "dataSeries1", "dataSeries2", "dataSeries3", "dataSeries4", "dataSeries5", "dataSeries6",
] as const;
export const CHART_SERIES_SCOPES = ["surface", "border", "fill", "stroke"] as const;

export type Colour = string | Oklch | Rgb;
export type View = "normal" | "protanopia" | "deuteranopia" | "tritanopia";
export interface ClosestPair { a: number; b: number; view: View; deltaE: number }
export interface SolvedSeries {
  chroma: number;
  /** The contrast level each series took, in series order. */
  levels: number[];
  series: { l: number; c: number; h: number }[];
  hexes: string[];
  worst: ClosestPair;
}

export class ChartSeriesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChartSeriesError";
  }
}

const VIEWS: [View, (c: Colour) => Colour][] = [
  ["normal", (c) => c],
  ["protanopia", filterDeficiencyProt(1)],
  ["deuteranopia", filterDeficiencyDeuter(1)],
  ["tritanopia", filterDeficiencyTrit(1)],
];

/** OKLab distance × 100. About 2 is a barely visible difference side by side. */
export function deltaE(a: Colour, b: Colour): number {
  const A = oklab(a)!;
  const B = oklab(b)!;
  return 100 * Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b);
}

/** The pair's distance as it is shown: under the floor when it is (D219). */
export const shownDeltaE = (worst: ClosestPair): number => belowLimit(worst.deltaE, CHART_DELTA_E_FLOOR, 1);

/** The closest pair in the words the gate's failure and the warnings share. */
export function describeClosestPair(worst: ClosestPair): string {
  return `dataSeries${worst.a} and dataSeries${worst.b} are ΔE ${shownDeltaE(worst).toFixed(1)} apart under ${worst.view}`;
}

/** The warning a consumer or generated theme carries when its best solve is
 * under the ΔE floor, or null when it clears it. */
export function chartFloorWarning(theme: string, worst: ClosestPair): string | null {
  if (worst.deltaE >= CHART_DELTA_E_FLOOR) return null;
  return `chart series in "${theme}": ${describeClosestPair(worst)}, under Psi's floor of ΔE ${CHART_DELTA_E_FLOOR}; the best solve for this canvas ships`;
}

/** The two series that are hardest to tell apart, over every pair and view. */
export function closestPair(colours: readonly Colour[]): ClosestPair {
  let worst: ClosestPair = { a: 0, b: 0, view: "normal", deltaE: Infinity };
  for (const [view, see] of VIEWS) {
    const seen = colours.map(see);
    for (let i = 0; i < seen.length; i++) {
      for (let j = i + 1; j < seen.length; j++) {
        const d = deltaE(seen[i]!, seen[j]!);
        if (d < worst.deltaE) worst = { a: i + 1, b: j + 1, view, deltaE: d };
      }
    }
  }
  return worst;
}

const oklchOf = (l: number, c: number, h: number): Oklch => ({ mode: "oklch", l, c, h });

/** The lightness at which a hue clears `target` on every surface, or null. */
function lightnessFor(
  c: number, h: number, surfaces: readonly string[], target: number, direction: "darker" | "lighter",
): number | null {
  let l: number | null = null;
  for (const against of surfaces) {
    const solved = solveL({ c, h, against, target, direction });
    if (!solved.cleared) return null;
    l = l === null ? solved.l : direction === "darker" ? Math.min(l, solved.l) : Math.max(l, solved.l);
  }
  return l;
}

const floor4 = (n: number) => Math.floor(n * 1e4) / 1e4;
const ceil4 = (n: number) => Math.ceil(n * 1e4) / 1e4;
const hexOf = (o: Oklch) => formatHex(clampChroma(o, "oklch"))!;
// Keyed by surface pair and direction: one entry per distinct canvas, so the
// key space stays small and the cache never needs to evict.
const cache = new Map<string, SolvedSeries>();

export function solveChartSeries(opts: {
  surfaces: readonly string[];
  direction: "darker" | "lighter";
}): SolvedSeries {
  const key = `${opts.surfaces.join(",")}|${opts.direction}`;
  const hit = cache.get(key);
  if (hit) return structuredClone(hit);
  const { surfaces, direction } = opts;

  // Every hue must reach every level at zero chroma, or no chroma will do.
  for (const h of CHART_HUES) {
    for (const t of CHART_LEVELS) {
      if (lightnessFor(0, h, surfaces, t, direction) === null) {
        throw new ChartSeriesError(
          `chart series: hue ${h} cannot reach ${t}:1 on ${surfaces.join(" and ")} (${direction})`,
        );
      }
    }
  }

  // Even chroma: the highest at which every hue reaches every level in sRGB.
  let lo = 0;
  let hi = 0.37;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const ok = CHART_HUES.every((h) => CHART_LEVELS.every((t) => {
      const l = lightnessFor(mid, h, surfaces, t, direction);
      return l !== null && displayable(oklchOf(l, mid, h));
    }));
    if (ok) lo = mid; else hi = mid;
  }
  const chroma = lo;
  const grid = CHART_HUES.map((h) => CHART_LEVELS.map((t) => oklchOf(lightnessFor(chroma, h, surfaces, t, direction)!, chroma, h)));

  // The assignment of levels that keeps every pair furthest apart. Each of the
  // 18 grid colours is seen under each view and taken to OKLab once, up front;
  // scoring an assignment is then the same min over 15 pairs × 4 views that
  // closestPair takes, without converting a colour 729 times over.
  const seen = VIEWS.map(([, see]) => grid.map((row) => row.map((o) => oklab(see(o))!)));
  let best = { score: -1, assignment: [] as number[] };
  for (let k = 0; k < CHART_LEVELS.length ** CHART_HUES.length; k++) {
    const assignment: number[] = [];
    let x = k;
    for (let i = 0; i < CHART_HUES.length; i++) {
      assignment.push(x % CHART_LEVELS.length);
      x = Math.floor(x / CHART_LEVELS.length);
    }
    let score = Infinity;
    scoring: for (const labs of seen) {
      for (let i = 0; i < assignment.length; i++) {
        const A = labs[i]![assignment[i]!]!;
        for (let j = i + 1; j < assignment.length; j++) {
          const B = labs[j]![assignment[j]!]!;
          const d = 100 * Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b);
          if (d < score) score = d;
          // Only a strictly higher score replaces the best, so stop early.
          if (score <= best.score) break scoring;
        }
      }
    }
    if (score > best.score) best = { score, assignment };
  }

  // Round towards more contrast, so a rounded series never drops below its
  // level: down when solving darker, up when solving lighter. Chroma rounds
  // down, which only moves a colour further inside sRGB.
  const roundL = direction === "darker" ? floor4 : ceil4;
  // Rounding chroma can still nudge a hex channel the wrong way (OKLab lightness
  // is not relative luminance), so a series that lands just under the 3:1 the
  // gate holds it to is stepped towards more contrast, 0.0001 at a time, until
  // every surface clears it. The 4.5 and 7 levels are targets, not gated, so
  // they keep the solved values.
  const GATE_RATIO = 3;
  const step = direction === "darker" ? -1e-4 : 1e-4;
  const series = best.assignment.map((t, i) => {
    const o = grid[i]![t]!;
    const c = floor4(o.c);
    let l = roundL(o.l);
    for (let n = 0; n < 200 && l >= 0 && l <= 1; n++) {
      const hex = hexOf(oklchOf(l, c, CHART_HUES[i]!));
      if (surfaces.every((s) => contrastOf(hex, s) >= GATE_RATIO)) break;
      l = Math.round((l + step) * 1e4) / 1e4;
    }
    const hex = hexOf(oklchOf(l, c, CHART_HUES[i]!));
    for (const surface of surfaces) {
      const ratio = contrastOf(hex, surface);
      if (ratio < GATE_RATIO) {
        throw new ChartSeriesError(
          `chart series: hue ${CHART_HUES[i]} reaches only ${ratio.toFixed(2)}:1 on ${surface}, under the ${GATE_RATIO}:1 floor (${direction})`,
        );
      }
    }
    return { l, c, h: CHART_HUES[i]! };
  });
  const hexes = series.map((s) => hexOf(oklchOf(s.l, s.c, s.h)));
  // The ΔE floor is not judged here: this is the best solve the canvas allows,
  // and `worst` says how close it came. The gate fails a shipped Psi theme
  // under the floor and warns for a consumer or generated one (D162).
  const worst = closestPair(hexes);
  const result: SolvedSeries = {
    chroma: floor4(chroma),
    levels: best.assignment.map((t) => CHART_LEVELS[t]!),
    series,
    hexes,
    worst,
  };
  cache.set(key, result);
  return structuredClone(result);
}

/** A theme with its six chart series solved from its own surfaces. Any series
 * the theme already carries (a customer theme starts from its base's) is
 * replaced, so every theme is solved against its own canvas. */
export function withChartSeries(theme: ThemeDef, palette: Palette, slots: SlotMap, scheme: "light" | "dark"): ThemeDef {
  const names = new Set<string>(CHART_SERIES_NAMES);
  const base: ThemeDef = Object.fromEntries(Object.entries(theme).filter(([name]) => !names.has(name)));
  const r = resolve(base, palette, slots);
  const solved = solveChartSeries({
    surfaces: [r.bgPrimary!.hex, r.bgSecondary!.hex],
    direction: scheme === "dark" ? "lighter" : "darker",
  });
  const out: ThemeDef = { ...base };
  solved.series.forEach((s, i) => {
    out[CHART_SERIES_NAMES[i]!] = token({
      from: ref.bgPrimary,
      l: set(s.l),
      c: set(s.c),
      h: set(s.h),
      scopes: [...CHART_SERIES_SCOPES],
    });
  });
  return out;
}

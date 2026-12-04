# D162 Chart Colours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship six categorical chart series solved per theme, gated on 3:1 contrast and on telling every pair apart under three colour-vision deficiencies, plus the `--psi-chart-*` role tokens.

**Architecture:** One file, `src/generate/chart-series.ts`, holds the hues, the levels, the solve and the ΔE measure. It also holds `withChartSeries`, which adds `dataSeries1`–`6` to a theme from that theme's own resolved surfaces. Every theme passes through it where it is born:
- `lightTheme` and `darkTheme` are their base definitions plus the solve;
- `assembleCustomerTheme` re-solves for each customer and generated theme.

The build therefore never sees a theme without series. The existing contrast gate checks 3:1 through twelve new `nonTextPairs`. A new check in `gateTheme` enforces the ΔE floor. A `chart` component family aliases the series and the role tokens.

**Tech Stack:** TypeScript token pipeline (`packages/tokens`), culori 4, Vitest, the MCP server (`packages/mcp`), Astro docs (`apps/site`, `packages/docs`).

**Spec:** `docs/superpowers/specs/2026-12-04-d162-chart-colours-design.md`. Read it before Task 1. Research behind it: the chart-colour research note, 2026-12-04.

## Global Constraints

- Node 24 (`.nvmrc`): `source ~/.nvm/nvm.sh && nvm use` in the repo root before the first `pnpm` command.
- Hues, in series order: `[260, 25, 155, 75, 300, 200]`.
- Contrast levels: `[3, 4.5, 7]` (WCAG 2), measured against both `bgPrimary` and `bgSecondary`; a light theme solves darker, a dark theme lighter.
- One chroma for all six series: the highest at which every hue reaches every level inside sRGB, on both surfaces. Bisect between 0 and 0.37, 30 iterations.
- Assignment search: all 729 (3⁶) assignments. Keep the one with the largest worst-case ΔE. On a tie, keep the first in enumeration order (assignment index `k` from 0, hue `i`'s level is digit `i` of `k` in base 3, least significant first).
- ΔE: OKLab Euclidean distance × 100, over all 15 pairs, in four views: normal, and culori's `filterDeficiencyProt(1)`, `filterDeficiencyDeuter(1)` and `filterDeficiencyTrit(1)`.
- Gate floor: worst ΔE ≥ **7** fails the build for Psi's shipped themes; a consumer or generated theme under it ships its best solve with a warning naming the pair, view and value. Every series ≥ **3:1** on `bgPrimary` and on `bgSecondary`, fatal for every theme.
- Rounding: lightness and chroma to 4 decimals, towards more contrast (lightness down when solving darker, up when solving lighter; chroma down). 3:1 on both surfaces is guaranteed: after rounding, lightness is nudged 0.0001 at a time towards more contrast until every surface clears it. 4.5 and 7 are placement targets, which 8-bit rounding can miss by about 0.02. Hue as given.
- Semantic tokens `dataSeries1`…`dataSeries6` (CSS `--psi-data-series1`…`6`), each `token({ from: ref.bgPrimary, l: set(L), c: set(C), h: set(H), scopes: ["surface", "border", "fill", "stroke"] })`.
- Chart family `--psi-chart-*`: `series-1`…`series-6` → `var(--psi-data-series1)`…`6`; `muted` → `var(--psi-fg-tertiary)`; `axis` → `var(--psi-fg-secondary)`; `grid` → `var(--psi-border-faint)`; `baseline` → `var(--psi-border-neutral)`; `surface` → `var(--psi-bg-primary)`; `up` → `var(--psi-fg-success)`; `down` → `var(--psi-fg-danger)`; `warning` → `var(--psi-fg-warning)`. No `series-7` or `series-8`.
- Expected values, measured by the spec on 2026-12-04 (series 1–6):
  - light: `#395078` `#75423e` `#639474` `#86673c` `#9282b2` `#2e777b`, chroma 0.072, worst ΔE 7.1;
  - dark: `#6280b1` `#af6e69` `#74ae88` `#805d27` `#ac98d1` `#006f73`, chroma 0.083, worst ΔE 7.8.
- `dist/` is generated: edit `src/` and `scripts/` only. Never hardcode colours in component CSS.
- Do not run `pnpm vr` locally. No story renders a chart, so no VR baseline should change. If CI's `vr` fails, stop and report.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Nothing in the repo names a consumer, a register, or a register row id.
- Gates before the PR: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`

---

### Task 1: The series solve

**Files:**
- Create: `packages/tokens/src/generate/chart-series.ts`
- Modify: `packages/tokens/src/generate/culori-shim.d.ts`
- Modify: `packages/tokens/src/generate/index.ts` (exports)
- Test: `packages/tokens/__tests__/chart-series.test.ts`

**Interfaces:**
- Produces, from `src/generate/chart-series.ts`:
  - `CHART_HUES: readonly [260, 25, 155, 75, 300, 200]`, `CHART_LEVELS: readonly [3, 4.5, 7]`, `CHART_DELTA_E_FLOOR = 7`
  - `CHART_SERIES_NAMES: readonly ["dataSeries1", …, "dataSeries6"]`, `CHART_SERIES_SCOPES: readonly ["surface", "border", "fill", "stroke"]`
  - `type Colour = string | Oklch | Rgb`
  - `deltaE(a: Colour, b: Colour): number`
  - `closestPair(colours: readonly Colour[]): { a: number; b: number; view: "normal" | "protanopia" | "deuteranopia" | "tritanopia"; deltaE: number }` (`a`, `b` are 1-based series numbers)
  - `solveChartSeries(opts: { surfaces: readonly string[]; direction: "darker" | "lighter" }): { chroma: number; levels: number[]; series: { l: number; c: number; h: number }[]; hexes: string[]; worst: ClosestPair }`
  - `class ChartSeriesError extends Error`

- [ ] **Step 1: Extend the culori type shim**

Add inside `declare module "culori" { … }` in `src/generate/culori-shim.d.ts`:

```ts
  export interface Oklab {
    mode: "oklab";
    l: number;
    a: number;
    b: number;
    alpha?: number;
  }
  export function oklab(color: string | Oklch | Rgb): Oklab | undefined;
  /** True when the colour is inside sRGB without clamping. */
  export function displayable(color: string | Oklch | Rgb): boolean;
  /** Colour-vision deficiency simulation (Machado et al.); severity 0..1. */
  export function filterDeficiencyProt(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyDeuter(severity?: number): (color: string | Oklch | Rgb) => Rgb;
  export function filterDeficiencyTrit(severity?: number): (color: string | Oklch | Rgb) => Rgb;
```

Also add a sentence to the shim's header comment: `oklab`, `displayable` and the `filterDeficiency*` functions are here for `chart-series.ts` (D162).

- [ ] **Step 2: Write the failing test**

`packages/tokens/__tests__/chart-series.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  CHART_HUES,
  CHART_LEVELS,
  ChartSeriesError,
  closestPair,
  deltaE,
  solveChartSeries,
} from "../src/generate/chart-series.js";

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

  it("refuses a canvas that leaves no solution, naming the hue and the level", () => {
    // A mid-grey canvas: no colour reaches 7:1 against it in either direction's half.
    expect(() => solveChartSeries({ surfaces: ["#777777"], direction: "darker" })).toThrow(ChartSeriesError);
    expect(() => solveChartSeries({ surfaces: ["#777777"], direction: "darker" })).toThrow(/hue \d+ .*7:1/);
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/chart-series.test.ts`
Expected: FAIL, because `../src/generate/chart-series.js` cannot be resolved.

- [ ] **Step 4: Write the implementation**

`packages/tokens/src/generate/chart-series.ts`:

```ts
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
import { solveL } from "./solve.js";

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

  // The assignment of levels that keeps every pair furthest apart.
  let best = { score: -1, assignment: [] as number[] };
  for (let k = 0; k < CHART_LEVELS.length ** CHART_HUES.length; k++) {
    const assignment: number[] = [];
    let x = k;
    for (let i = 0; i < CHART_HUES.length; i++) {
      assignment.push(x % CHART_LEVELS.length);
      x = Math.floor(x / CHART_LEVELS.length);
    }
    const score = closestPair(assignment.map((t, i) => grid[i]![t]!)).deltaE;
    if (score > best.score) best = { score, assignment };
  }

  // Round towards more contrast, so a rounded series never drops below its
  // level: down when solving darker, up when solving lighter. Chroma rounds
  // down, which only moves a colour further inside sRGB.
  const roundL = direction === "darker" ? floor4 : ceil4;
  const series = best.assignment.map((t, i) => {
    const o = grid[i]![t]!;
    return { l: roundL(o.l), c: floor4(o.c), h: CHART_HUES[i]! };
  });
  const hexes = series.map((s) => hexOf(oklchOf(s.l, s.c, s.h)));
  const worst = closestPair(hexes);
  if (worst.deltaE < CHART_DELTA_E_FLOOR) {
    throw new ChartSeriesError(
      `chart series: series ${worst.a} and ${worst.b} are ΔE ${worst.deltaE.toFixed(1)} apart under ${worst.view} on ${surfaces.join(" and ")}; the floor is ${CHART_DELTA_E_FLOOR}`,
    );
  }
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
```

`packages/tokens/src/generate/index.ts`: add

```ts
export {
  solveChartSeries,
  closestPair,
  deltaE,
  ChartSeriesError,
  CHART_HUES,
  CHART_LEVELS,
  CHART_DELTA_E_FLOOR,
  CHART_SERIES_NAMES,
} from "./chart-series.js";
```

- [ ] **Step 5: Run the test**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/chart-series.test.ts && pnpm --filter @handamade/psi-tokens exec tsc --noEmit -p .`
Expected: PASS, and no type errors. If the light or dark hexes differ from the expected values by at most 1 in any RGB channel, the spec's measurement and this code round at slightly different points. In that case, update the test and the spec's table (part 1) to the code's output, and say so in the report. If they differ by more, or the chroma differs by more than 0.002, stop and report: the solve does not match the spec.

If the mid-grey test does not throw, try `#808080` and `direction: "lighter"`. Use whichever canvas leaves 7:1 unreachable, and say so in the report.

- [ ] **Step 6: Commit**

```bash
git add packages/tokens/src/generate packages/tokens/__tests__/chart-series.test.ts
git commit -m "feat(tokens): solve six chart series per surface, gated on telling them apart (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Every theme carries its series

**Files:**
- Modify: `packages/tokens/src/generate/chart-series.ts` (add `withChartSeries`)
- Modify: `packages/tokens/src/themes/light.ts`, `packages/tokens/src/themes/dark.ts`
- Modify: `packages/tokens/src/themes/customers/index.ts` (`assembleCustomerTheme`)
- Test: `packages/tokens/__tests__/chart-series-themes.test.ts`

**Interfaces:**
- Consumes: `solveChartSeries`, `CHART_SERIES_NAMES`, `CHART_SERIES_SCOPES` from Task 1.
- Produces: `withChartSeries(theme: ThemeDef, palette: Palette, slots: SlotMap, scheme: "light" | "dark"): ThemeDef`. `lightTheme` and `darkTheme` gain `dataSeries1`–`6`, and so does any theme from `assembleCustomerTheme`.

- [ ] **Step 1: Write the failing test**

`packages/tokens/__tests__/chart-series-themes.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { CHART_SERIES_NAMES } from "../src/generate/chart-series.js";

const hexes = (r: ReturnType<typeof resolve>) => CHART_SERIES_NAMES.map((n) => r[n]!.hex);

describe("every theme carries its chart series (D162)", () => {
  it("light and dark carry the spec's series, scoped to fills, strokes and borders", () => {
    expect(hexes(resolve(lightTheme, defaultPalette, defaultSlots))).toEqual(
      ["#395078", "#75423e", "#639474", "#86673c", "#9282b2", "#2e777b"],
    );
    expect(hexes(resolve(darkTheme, defaultPalette, defaultSlots))).toEqual(
      ["#6280b1", "#af6e69", "#74ae88", "#805d27", "#ac98d1", "#006f73"],
    );
    for (const name of CHART_SERIES_NAMES) {
      expect(lightTheme[name]!.scopes).toEqual(["surface", "border", "fill", "stroke"]);
      expect(darkTheme[name]!.scopes).toEqual(["surface", "border", "fill", "stroke"]);
    }
  });

  it("solves each customer theme against its own surfaces, not its base's", () => {
    for (const [name, c] of Object.entries(customerThemes)) {
      const r = resolve(assembleCustomerTheme(c), c.palette, c.slots);
      expect(hexes(r), name).toHaveLength(6);
    }
    const acme = customerThemes.acme!;
    const acmeHexes = hexes(resolve(assembleCustomerTheme(acme), acme.palette, acme.slots));
    expect(acmeHexes).toEqual(["#39527a", "#77433f", "#477859", "#a78659", "#776695", "#4e979a"]);
  });

  it("writes each series as an absolute OKLCH value over the canvas", () => {
    const t = lightTheme.dataSeries1!;
    expect(t.from).toEqual({ kind: "ref", name: "bgPrimary" });
    expect(t.h).toEqual({ op: "set", value: 260 });
  });
});
```

Before writing the last test, read `src/dsl/builders.ts`. If `ref.bgPrimary` or `set(260)` builds a different shape from `{ kind: "ref", name: "bgPrimary" }` or `{ op: "set", value: 260 }`, write the assertions against the shapes the builders actually return: compare with `ref.bgPrimary` and `set(260)` themselves.

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/chart-series-themes.test.ts`
Expected: FAIL. `r.dataSeries1` is undefined.

- [ ] **Step 3: Add `withChartSeries`**

Append to `src/generate/chart-series.ts`:

```ts
import { resolve } from "../dsl/resolver.js";
import { ref, set, token } from "../dsl/builders.js";
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";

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
  const out: Record<string, ThemeDef[string]> = { ...base };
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
```

Move these three imports to the top of the file, beside the others. If `ThemeDef[string]` is not a valid type, use `TokenDef` from `../dsl/types.js`.

- [ ] **Step 4: Solve the base themes**

`src/themes/light.ts`: rename the object to `lightBase` (`const lightBase: ThemeDef = { … }`), and add after it:

```ts
/** D162: the base plus six chart series solved from its own surfaces. */
export const lightTheme: ThemeDef = withChartSeries(lightBase, defaultPalette, defaultSlots, "light");
```

with imports `import { withChartSeries } from "../generate/chart-series.js";` and `import { defaultPalette, defaultSlots } from "../palettes/default.js";`.

`src/themes/dark.ts`: the same, `darkBase` and `"dark"`.

If either import creates a cycle that fails at load (an `undefined` import or a "before initialization" error), stop and report the cycle rather than restructuring modules.

- [ ] **Step 5: Re-solve customer themes**

`src/themes/customers/index.ts`, `assembleCustomerTheme`: replace `return merged;` with:

```ts
  // D162: chart series are solved against this theme's own surfaces.
  return withChartSeries(merged, c.palette, c.slots, customerColorScheme(c));
```

and import `withChartSeries` from `../../generate/chart-series.js`.

- [ ] **Step 6: Run all token tests and the build**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run && pnpm --filter @handamade/psi-tokens build`
Expected: all pass. The build validates scope consistency across themes and the shadow-prefix rule, and both still pass with the new names. If a test pins the number of semantic tokens, raise it by 6. If the Ember assertion is missing because the test only pins Acme, that is intended: the spec's Ember row is reported, not pinned.

- [ ] **Step 7: Commit**

```bash
git add packages/tokens/src packages/tokens/__tests__
git commit -m "feat(tokens): every theme carries six chart series solved from its own surfaces (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The gate

**Files:**
- Modify: `packages/tokens/src/contrast-matrix.ts` (`nonTextPairs`)
- Modify: `packages/tokens/src/theme/gate.ts` (`ThemeGateError`, `gateTheme`)
- Modify: `packages/tokens/scripts/build.ts` (print chart failures)
- Test: `packages/tokens/__tests__/chart-gate.test.ts`

**Interfaces:**
- Consumes: `closestPair`, `CHART_DELTA_E_FLOOR`, `CHART_SERIES_NAMES` from Task 1, and the themes from Task 2.
- Produces: `ThemeGateError.chartFailures: readonly string[]`; twelve `nonTextPairs` entries (`dataSeriesN` on `bgPrimary` and on `bgSecondary`, `minRatio: 3`).

- [ ] **Step 1: Write the failing test**

`packages/tokens/__tests__/chart-gate.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { nonTextPairs } from "../src/contrast-matrix.js";
import { ref, set, token } from "../src/dsl/builders.js";

const gate = (theme: typeof lightTheme) => () => gateTheme("trial", theme, defaultPalette, defaultSlots);

describe("the chart gate (D162)", () => {
  it("passes every shipped theme", () => {
    expect(gate(lightTheme)).not.toThrow();
    expect(gate(darkTheme)).not.toThrow();
    for (const [name, c] of Object.entries(customerThemes)) {
      expect(() => gateTheme(name, assembleCustomerTheme(c), c.palette, c.slots, c.componentOverrides)).not.toThrow();
    }
  });

  it("holds every series to 3:1 on both chart surfaces", () => {
    for (let n = 1; n <= 6; n++) {
      for (const bg of ["bgPrimary", "bgSecondary"]) {
        expect(nonTextPairs).toContainEqual({ fg: `dataSeries${n}`, bg, minRatio: 3 });
      }
    }
  });

  it("fails two series that cannot be told apart, naming them", () => {
    const twins = { ...lightTheme, dataSeries2: lightTheme.dataSeries1! };
    expect(gate(twins)).toThrow(ThemeGateError);
    expect(gate(twins)).toThrow(/dataSeries1 and dataSeries2 .*ΔE 0\.0/);
  });

  it("fails a series below 3:1", () => {
    const faint = {
      ...lightTheme,
      dataSeries3: token({ from: ref.bgPrimary, l: set(0.9), c: set(0.02), h: set(155), scopes: ["surface", "border", "fill", "stroke"] }),
    };
    expect(gate(faint)).toThrow(/dataSeries3 on bgPrimary/);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/chart-gate.test.ts`
Expected: FAIL. `nonTextPairs` lacks the entries, and the twins theme does not throw.

- [ ] **Step 3: Write the implementation**

`src/contrast-matrix.ts`, at the end of the `nonTextPairs` array:

```ts
  // D162 — each chart series is a graphical object (WCAG 1.4.11) on the page
  // and on a Panel or Card.
  ...[1, 2, 3, 4, 5, 6].flatMap((n) => [
    { fg: `dataSeries${n}`, bg: "bgPrimary", minRatio: 3 },
    { fg: `dataSeries${n}`, bg: "bgSecondary", minRatio: 3 },
  ]),
```

`src/theme/gate.ts`:
- Import `closestPair`, `CHART_DELTA_E_FLOOR` and `CHART_SERIES_NAMES` from `../generate/chart-series.js`.
- Give `ThemeGateError`'s constructor a fourth parameter, `readonly chartFailures: readonly string[] = []`. Before `super(…)`, add:

```ts
    if (chartFailures.length > 0) parts.push(`${chartFailures.length} chart failures: ${chartFailures.join("; ")}`);
```

- In `gateTheme`, after computing `scopeViolations`:

```ts
  // D162 — every pair of chart series told apart under three deficiencies.
  const chartFailures: string[] = [];
  const series = CHART_SERIES_NAMES.map((n) => resolved[n]?.hex);
  if (series.every((hex): hex is string => hex !== undefined)) {
    const worst = closestPair(series);
    if (worst.deltaE < CHART_DELTA_E_FLOOR) {
      chartFailures.push(
        `dataSeries${worst.a} and dataSeries${worst.b} are ΔE ${worst.deltaE.toFixed(1)} apart under ${worst.view} (need ${CHART_DELTA_E_FLOOR})`,
      );
    }
  } else {
    chartFailures.push("the theme does not carry all six chart series");
  }
```

- Change the throw condition to `contrastFailures.length > 0 || scopeViolations.length > 0 || chartFailures.length > 0` and pass `chartFailures` as the fourth argument.

`scripts/build.ts`, in the `catch` that prints gate failures, add:

```ts
        if (e.chartFailures.length > 0) {
          console.error(`  CHART FAILURES in ${themeName}:`);
          for (const f of e.chartFailures) console.error(`    ${f}`);
        }
```

- [ ] **Step 4: Run the tests and the build**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run && pnpm --filter @handamade/psi-tokens build`
Expected: all pass. The build prints "contrast and scope gates passed" for all four themes. If a test counts `nonTextPairs`, raise it by 12. If a test of `checkContrast` or the MCP's contrast report counts pairs, raise it by 12 too, and name the file in the report.

- [ ] **Step 5: Commit**

```bash
git add packages/tokens/src/contrast-matrix.ts packages/tokens/src/theme/gate.ts packages/tokens/scripts/build.ts packages/tokens/__tests__
git commit -m "feat(tokens): the chart gate, 3:1 on both surfaces and ΔE 7 between every pair (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The chart family, DTCG and the guidance

**Files:**
- Create: `packages/tokens/src/components/chart.ts`
- Modify: `packages/tokens/src/components/registry.ts`
- Modify: `packages/tokens/scripts/emit-dtcg.ts` (`GROUPS`)
- Modify: `packages/tokens/src/guidance.ts` (a `charts` entry after `elevation`)
- Test: `packages/tokens/__tests__/chart-tokens.test.ts`

**Interfaces:**
- Consumes: `dataSeries1`–`6` from Task 2.
- Produces: `chartVars`, the `chart` registry family, the DTCG group `color.data`, and `guidance.charts`.

- [ ] **Step 1: Write the failing test**

`packages/tokens/__tests__/chart-tokens.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { chartVars } from "../src/components/chart.js";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { guidance } from "../src/guidance.js";

describe("chart tokens (D162)", () => {
  it("aliases six series and the role tokens", () => {
    expect(chartVars).toEqual({
      "series-1": "var(--psi-data-series1)",
      "series-2": "var(--psi-data-series2)",
      "series-3": "var(--psi-data-series3)",
      "series-4": "var(--psi-data-series4)",
      "series-5": "var(--psi-data-series5)",
      "series-6": "var(--psi-data-series6)",
      muted: "var(--psi-fg-tertiary)",
      axis: "var(--psi-fg-secondary)",
      grid: "var(--psi-border-faint)",
      baseline: "var(--psi-border-neutral)",
      surface: "var(--psi-bg-primary)",
      up: "var(--psi-fg-success)",
      down: "var(--psi-fg-danger)",
      warning: "var(--psi-fg-warning)",
    });
    expect(componentVars.chart).toBe(chartVars);
  });

  it("is declared again on every themed element", () => {
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    for (const key of Object.keys(chartVars)) expect(scopes.get(`--psi-chart-${key}`), key).toBe("theme");
    expect(emitComponentVarsCSS("chart", chartVars, scopes)).toContain(":where(:root, [data-psi-theme]) {");
  });

  it("files the series under color.data in DTCG", () => {
    const d = JSON.parse(emitDTCG("light", resolve(lightTheme, defaultPalette, defaultSlots)));
    expect(Object.keys(d.color.data).sort()).toEqual(["series1", "series2", "series3", "series4", "series5", "series6"]);
  });

  it("documents how to use the series", () => {
    expect(guidance.charts.order).toMatch(/1 to 6/);
    expect(guidance.charts.meaning).toMatch(/--psi-chart-up/);
    expect(guidance.charts.moreThanSix).toMatch(/Other/);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-tokens exec vitest run __tests__/chart-tokens.test.ts`
Expected: FAIL, because `../src/components/chart.js` cannot be resolved.

- [ ] **Step 3: Write the implementation**

`packages/tokens/src/components/chart.ts`:

```ts
/** Chart tokens (--psi-chart-*), D162: the contract the charts package draws
 * with. The series alias the six per-theme dataSeries tokens; the roles alias
 * tokens Psi already gates. Every value names a theme colour, so D139 declares
 * the family again on every [data-psi-theme] element. */
export const chartVars: Record<string, string> = {
  "series-1": "var(--psi-data-series1)",
  "series-2": "var(--psi-data-series2)",
  "series-3": "var(--psi-data-series3)",
  "series-4": "var(--psi-data-series4)",
  "series-5": "var(--psi-data-series5)",
  "series-6": "var(--psi-data-series6)",
  // De-emphasised and comparison marks.
  muted: "var(--psi-fg-tertiary)",
  // Tick labels.
  axis: "var(--psi-fg-secondary)",
  grid: "var(--psi-border-faint)",
  // The zero line and a crosshair.
  baseline: "var(--psi-border-neutral)",
  // The ring around a dot, a hollow mark.
  surface: "var(--psi-bg-primary)",
  // Meaning, not series: pair each with a sign or an arrow (WCAG 1.4.1).
  up: "var(--psi-fg-success)",
  down: "var(--psi-fg-danger)",
  warning: "var(--psi-fg-warning)",
};
```

`registry.ts`: import `chartVars` from `./chart.js`, and add `chart: chartVars,` to `componentVars` after `card: cardVars,`.

`scripts/emit-dtcg.ts`: add `"data"` to `GROUPS`, as `const GROUPS = ["bg", "fg", "fill", "border", "scrim", "shadow", "data"] as const;`. If `"shadow"` is not in the list, keep the list as it is and append `"data"`.

`src/guidance.ts`, after the `elevation` entry:

```ts
  // D162 — six categorical series, solved per theme and gated.
  charts: {
    series: "--psi-chart-series-1 … --psi-chart-series-6. Solved per theme: every series clears 3:1 on the page (--psi-bg-primary) and on a Panel or Card (--psi-bg-secondary), and every pair stays apart (ΔE 7 or more) with normal vision and with protanopia, deuteranopia and tritanopia simulated.",
    order: "Use the series in order, 1 to 6. The order is what keeps neighbours apart for colour-blind readers.",
    meaning: "Never use a series to mean good, bad or warning. Use --psi-chart-up, --psi-chart-down and --psi-chart-warning, each with a sign or an arrow beside the colour, because up and down are still red against green (WCAG 1.4.1).",
    moreThanSix: "Past six categories, group the rest as Other in --psi-chart-muted, or label marks directly. Colour alone does not tell more than six apart.",
    roles: "--psi-chart-axis for tick labels, --psi-chart-grid for gridlines, --psi-chart-baseline for the zero line, --psi-chart-muted for comparison and de-emphasised marks, --psi-chart-surface for the ring around a dot.",
    surfaces: "The 3:1 guarantee covers the page and a Panel or Card. On any other surface, check the contrast yourself.",
  },
```

- [ ] **Step 4: Build and run the tests**

Run: `pnpm --filter @handamade/psi-tokens build && pnpm --filter @handamade/psi-tokens exec vitest run && pnpm --dir packages/docs exec vitest run`
Expected: all pass. `grep -c -- "--psi-chart-series-1" packages/tokens/dist/components.css` prints `1`.

- [ ] **Step 5: Commit**

```bash
git add packages/tokens/src/components packages/tokens/scripts/emit-dtcg.ts packages/tokens/src/guidance.ts packages/tokens/__tests__/chart-tokens.test.ts
git commit -m "feat(tokens): the chart token family, DTCG data group and chart guidance (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The Charts section on the Color token page

**Files:**
- Modify: `apps/site/src/pages/docs/tokens/[group].astro` (`sections.color`, and the `color` page's body after the Semantic colours table)
- Modify: `packages/docs/src/markdown.ts` (`tokenPageMd`, `case "color"`)

**Interfaces:**
- Consumes: `guidance.charts` (Task 4). The section's text is written out below, so it does not depend on the guidance object's shape.

- [ ] **Step 1: Add the heading to the page's section list**

In `[group].astro`, change `color: [{ slug: "semantic-colours", text: "Semantic colours" }],` to:

```ts
  color: [
    { slug: "semantic-colours", text: "Semantic colours" },
    { slug: "charts", text: "Charts" },
  ],
```

- [ ] **Step 2: Add the section to the page**

In the `page.slug === "color"` block, after the `</ScrollRegion>` that closes the Semantic colours table, add:

```astro
        <HeadingAnchor level={2} id="charts">Charts</HeadingAnchor>
        <p>
          Six series, <code>--psi-chart-series-1</code> to <code>--psi-chart-series-6</code>, solved for each theme.
          Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and
          with protanopia, deuteranopia and tritanopia simulated. The build fails a theme that would break either rule.
        </p>
        <ul>
          <li>Use the series in order, 1 to 6.</li>
          <li>
            Never use a series to mean good, bad or warning. Use <code>--psi-chart-up</code>,{" "}
            <code>--psi-chart-down</code> and <code>--psi-chart-warning</code>, each with a sign or an arrow beside the
            colour.
          </li>
          <li>
            Past six categories, group the rest as Other in <code>--psi-chart-muted</code>, or label marks directly.
          </li>
          <li>
            <code>--psi-chart-axis</code>, <code>--psi-chart-grid</code>, <code>--psi-chart-baseline</code> and{" "}
            <code>--psi-chart-surface</code> are for tick labels, gridlines, the zero line and the ring around a dot.
          </li>
          <li>The 3:1 guarantee covers the page and a Panel or Card. On any other surface, check it yourself.</li>
        </ul>
```

- [ ] **Step 3: Add the same section to the markdown twin**

In `packages/docs/src/markdown.ts`, `case "color"`, add as the next argument of the `out.push(…)` call, after the `table(…)` argument:

```ts
        "## Charts\n\nSix series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated. The build fails a theme that would break either rule.\n\n- Use the series in order, 1 to 6.\n- Never use a series to mean good, bad or warning. Use `--psi-chart-up`, `--psi-chart-down` and `--psi-chart-warning`, each with a sign or an arrow beside the colour.\n- Past six categories, group the rest as Other in `--psi-chart-muted`, or label marks directly.\n- `--psi-chart-axis`, `--psi-chart-grid`, `--psi-chart-baseline` and `--psi-chart-surface` are for tick labels, gridlines, the zero line and the ring around a dot.\n- The 3:1 guarantee covers the page and a Panel or Card. On any other surface, check it yourself.",
```

- [ ] **Step 4: Build the site and run its gate**

Run: `pnpm build && node tools/check-docs-drift.mjs && pnpm --dir apps/site build && pnpm test:site`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add apps/site/src/pages/docs/tokens packages/docs/src/markdown.ts
git commit -m "docs: the Charts section on the Color token page (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: The `theme` tool shows a generated theme's series

**Files:**
- Modify: `packages/mcp/src/theme.ts` (`themeMarkdown`)
- Test: `packages/mcp/__tests__/theme.test.ts`

**Interfaces:**
- Consumes: `ChartSeriesError`, `closestPair` and `CHART_SERIES_NAMES` from `@handamade/psi-tokens/generate` (exported in Task 1). A generated theme's series come through `deriveTheme`, which assembles through `assembleCustomerTheme` (Task 2), and they land in `member.customProperties` and so in its CSS with no change.

- [ ] **Step 1: Write the failing test**

Add to `packages/mcp/__tests__/theme.test.ts`:

```ts
describe("themeMarkdown chart series (D162)", () => {
  it("lists six series for light and dark, with the CSS carrying them", () => {
    const md = themeMarkdown({ hue: 250 });
    expect(md).toContain("## Chart series");
    expect(md).toMatch(/\| 1 \| `#[0-9a-f]{6}` \| `#[0-9a-f]{6}` \|/);
    expect(md).toMatch(/\| 6 \| `#[0-9a-f]{6}` \| `#[0-9a-f]{6}` \|/);
    expect(md).toContain("--psi-data-series1:");
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @handamade/psi-mcp exec vitest run __tests__/theme.test.ts`
Expected: the new test fails on `## Chart series`. The `--psi-data-series1:` assertion may already pass.

- [ ] **Step 3: Write the implementation**

In `packages/mcp/src/theme.ts`:
- Import `ChartSeriesError`, `closestPair` and `CHART_SERIES_NAMES` from `@handamade/psi-tokens/generate`.
- In `themeMarkdown`'s `catch`, put a branch for a chart failure first:

```ts
  } catch (err) {
    if (err instanceof ChartSeriesError) {
      throw new ThemeError(`The solver could not give this theme chart series that pass Psi's chart gate: ${err.message}`);
    }
    throw new ThemeError(`The solver could not bring this theme to WCAG AA: ${(err as Error).message}`);
  }
```

- After the `## Contrast` section in the returned array, add:

```ts
      "## Chart series",
      "Solved for this theme: each clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and three colour-vision deficiencies simulated. Use them in order through `--psi-chart-series-1` to `-6`.",
      [
        "| Series | Light | Dark |",
        "|---|---|---|",
        ...CHART_SERIES_NAMES.map((n, i) => `| ${i + 1} | \`${pair.light.resolved[n]!.hex}\` | \`${pair.dark.resolved[n]!.hex}\` |`),
        "",
        `Closest pair: ΔE ${closestPair(CHART_SERIES_NAMES.map((n) => pair.light.resolved[n]!.hex)).deltaE.toFixed(1)} light, ${closestPair(CHART_SERIES_NAMES.map((n) => pair.dark.resolved[n]!.hex)).deltaE.toFixed(1)} dark.`,
      ].join("\n"),
```

Read the array first: if `## Contrast` is not the last section, put the new section right after the contrast table's entry.

- [ ] **Step 4: Run the MCP tests**

Run: `pnpm build && pnpm --filter @handamade/psi-mcp exec vitest run`
Expected: all pass. If a snapshot of `themeMarkdown` exists, update it and name it in the report.

- [ ] **Step 5: Commit**

```bash
git add packages/mcp/src/theme.ts packages/mcp/__tests__/theme.test.ts
git commit -m "feat(mcp): the theme tool lists a generated theme's chart series (D162)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: The changeset, the decision range and the gates

**Files:**
- Create: `.changeset/d162-chart-colours.md`
- Modify: `CLAUDE.md` (`**D1–D161**` → `**D1–D162**`; if it still reads `D1–D160`, change that to `D1–D162`)

- [ ] **Step 1: Write the changeset**

`.changeset/d162-chart-colours.md`:

```md
---
"@handamade/psi-tokens": minor
"@handamade/psi-mcp": minor
---

Chart colours: six categorical series, `--psi-chart-series-1` to `--psi-chart-series-6`, solved for each theme from six fixed hues. Every series clears 3:1 on the page and on a Panel or Card, and every pair stays apart with normal vision and with protanopia, deuteranopia and tritanopia simulated; the build fails a theme that would break either rule. The values live in `--psi-data-series1` to `--psi-data-series6`. Chart role tokens alias tokens Psi already has: `--psi-chart-muted`, `-axis`, `-grid`, `-baseline` and `-surface`, and `--psi-chart-up`, `-down` and `-warning` for meaning, which should always come with a sign or an arrow. The `theme` tool lists a generated theme's series. (D162)
```

If `@handamade/psi-mcp` is versioned in lockstep and the release config rejects naming it here, keep only the tokens line and say so in the report.

- [ ] **Step 2: Update the decision range**

In `CLAUDE.md`, change the decision log range to `**D1–D162**`.

- [ ] **Step 3: Run every gate**

Run: `pnpm build && node tools/check-docs-drift.mjs && pnpm test && pnpm lint && pnpm --dir apps/site build && pnpm test:site`
Expected: every command passes. Do not run `pnpm vr`.

- [ ] **Step 4: Commit**

```bash
git add .changeset/d162-chart-colours.md CLAUDE.md
git commit -m "chore: D162 changeset and decision range

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the plan

- Before opening the PR, check D162 again: no `### D162` on `origin/main` from another branch, and no open PR claiming it.
- CI's `vr` job should pass unchanged, because no story renders a chart. If it fails, stop and report the stories that changed.
- At the 0.44.0 release, the Figma library gains the six series per theme and the chart role tokens as variables (D144).

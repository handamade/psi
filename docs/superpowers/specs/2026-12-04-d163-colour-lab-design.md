# Colour lab: a private tool for seeing and choosing colours (D163)

Date: 2026-12-04. Status: **Implemented** on branch `d163-colour-lab`; design approved in conversation 2026-12-04.

This spec first claimed D162, which chart colours (#238) claimed in parallel. It moved to D163, which on 2026-12-04
had no `## Decisions` entry in any spec, no mention on any branch on `origin` or in any worktree, and no open PR.
**Check it again when the PR opens.**

## Why

Psi's colours are OKLCH formulas solved against contrast targets (D19, D37, D39), and D162 adds six chart series
solved per theme and gated on telling them apart. Nothing shows that space. To see where
`fgAccent` sits, what its neighbours would be, how much room a hue has, or whether six chart series stay apart for a
colourblind reader, the owner has to run throwaway scripts. The research note
`docs/research/2026-12-04-chart-colours-contrast-solved.md` was written that way.

The prompt was three OKLCH tools reviewed on 2026-12-04: oklch.com, oklch.fyi and Evil Martians' Harmonizer.
Harmonizer's swatch lines, rows per hue with columns at fixed contrast steps, are the view the owner wanted, plus a
place to build and check chart colours and to pick additional colours by hand.

The owner chose:

- **Private and read-only.** A tool for the owner, not a docs page. It reads Psi's colours and never writes them. A
  chosen value is copied into `packages/tokens/src` by hand.
- **Two views:** swatch lines, and a chart workbench. A hue × lightness map and a single-hue L × C slice were shown and
  not chosen.
- **Every way of picking:** add a hue row, click a cell, nudge with sliders, edit the contrast steps and chroma mode.
- **A theme switcher where picks re-solve,** because a pick is a recipe, not a hex.
- **Output by copying:** one colour, or the set as a snippet. State lives in the URL.
- **Gradients later,** in their own spec (see Follow-ups).

## What's there today

Read on `main` at `5e7efd63` (0.43.0, with D161 merged).

- `@handamade/psi-tokens/generate` exports `solveL`, `hexFor`, `contrastOf` and `parseColor`
  (`packages/tokens/src/generate/solve.ts`). `solveL` binary-searches lightness until a WCAG ratio is met against a
  canvas and returns `cleared: false` when the target is out of reach. `derive.ts` responds to that by lowering
  chroma and solving again.
- `@handamade/psi-tokens/resolved/<theme>.json` exists for `light`, `dark`, `ember` and `acme`. Each holds every
  semantic token's resolved `oklch`, `hex`, formula and scopes, plus `colorScheme`.
- `packages/tokens/src/palettes/default.ts` is the shape palette anchors take: `name: { l, c, h }`.
- `apps/ledger` is the precedent for a private workspace app: Vite + React, `workspace:*` on `psi-react` and
  `psi-tokens`, not deployed. The root `pnpm build` runs `pnpm -r run build`, so it typechecks and builds with
  everything else.
- `apps/storybook/src/lab/motion` (branch `chore/switch-motion-lab`, not merged) is an earlier lab, kept on a
  not-for-merge branch inside Storybook.
- Psi has `SegmentedControl`, `Select`, `Input`, `CopyButton`, `Card`, `Table` and `Button`. It has **no slider**.

**What D162 adds** (read on `origin/d162-chart-colours` at `32470327`, PR #238, open):

- Every theme carries `dataSeries1` … `dataSeries6` in its resolved JSON, with scopes
  `["surface", "border", "fill", "stroke"]`.
- `@handamade/psi-tokens/generate` exports `solveChartSeries`, `closestPair`, `deltaE`, `CHART_HUES`
  (260, 25, 155, 75, 300, 200), `CHART_LEVELS` (3, 4.5, 7) and `CHART_DELTA_E_FLOOR` (7).
- `solveChartSeries({ surfaces, direction })` returns the even chroma, the level each series took, the series and the
  closest pair. It solves against every surface given and keeps the lower ratio. The build passes `bgPrimary` and
  `bgSecondary`. It **only solves `CHART_HUES`**: it takes no hue list.
- `closestPair` measures ΔE (OKLab × 100) under normal vision and culori's protanopia, deuteranopia and tritanopia
  filters at severity 1, and returns the worst pair. The D162 gate fails Psi's own themes below ΔE 7.
- The shipped series round lightness towards more contrast and nudge it until 3:1 clears on both surfaces, so a
  shipped hex can sit a hair darker (light) or lighter (dark) than an unrounded solve.

## Decisions

- **D163 — The repository gains `apps/colour-lab`, a private, read-only Vite + React app that shows Psi's colours as
  swatch lines solved against contrast steps, and checks candidate chart colours under colour-blindness
  simulation.** It is never deployed or published and carries no changeset. The sections below are its parts.

### 1. Where it lives, and what was rejected

`apps/colour-lab`, set up like `apps/ledger`. Started with `pnpm --dir apps/colour-lab dev`. It joins `pnpm build`,
`pnpm lint` and `pnpm test`, so a change to `psi-tokens` that breaks it fails CI rather than rotting it.

Rejected:

- **A dev-only route on the docs site.** `test:site` requires every page to have a markdown twin and a line in
  `/docs/llms.txt`. Keeping one route out of all of that is fragile, and a slip publishes a private tool.
- **A generated static HTML file.** Sliders, added rows and URL state need colour maths in the page. That means
  bundling anyway, or copying the solver, and a copy drifts from the build.
- **A Storybook lab, as the motion lab did.** Storybook is published, and `vr` renders every story at 0 differing
  pixels (D89). A lab that lasts would have to be fenced off from both. The motion lab avoided that by never merging.
  This tool is meant to stay.

### 2. A pick is a recipe

```ts
type Chroma = number | "max" | "even";
interface Pick { id: string; name: string; h: number; target: number; chroma: Chroma }
```

Lightness is never stored. It is solved so that `contrastOf(pick, surface) === target` on the current theme and
surface, using `solveL` with `direction` from the theme's `colorScheme`: `"darker"` on light, `"lighter"` on dark.
Switching theme or surface re-solves every pick. The same recipe gives a different hex on each theme, just as the
derived text tokens do.

`chroma` is resolved before solving:

- **A number:** used as given.
- **`"max"`:** 85% of the largest chroma sRGB allows at that hue and the solved lightness. The two depend on each
  other, so solve L at a provisional chroma, take the max there, and solve again. Two passes are enough to settle.
- **`"even"`:** the smallest `"max"` value across every row in the grid, excluding the neutral row (§4). For a grid
  cell it is evaluated at that column's step. For a pick it is evaluated at the pick's own target, which a slider
  may have moved off the grid's steps.

**Two ways a recipe can't be met as written.** `solveL` measures contrast on `hexFor`'s output, which is already
clamped to sRGB, so:

- **Chroma reduced.** The solved colour lies outside sRGB at the requested chroma, so what is shown and measured is
  the clamped colour, with less chroma than the recipe asks for. The lab compares the requested chroma with the
  chroma of the shown hex and marks the pick when the shown chroma is lower by more than 0.005. Example: hue 75,
  chroma 0.15, target 11:1 on light solves at L 0.323 and shows chroma 0.068.
- **Unreachable.** `solveL` returns `cleared: false`: even black (light themes) or white (dark themes) doesn't
  reach the target against this surface. Against light `bgPrimary` the ceiling is 18.2:1, and against dark it is
  19.6:1. The pick is shown at the extreme and marked.

### 3. State and the URL

```ts
interface LabState {
  v: 1;
  theme: "light" | "dark" | "ember" | "acme";
  surface: "chart" | string; // "chart" or a semantic token name; default "chart"
  steps: number[];           // default [1.15, 1.4, 1.8, 2.4, 3, 4.5, 6, 8, 11]
  chroma: Chroma;            // grid-wide mode; default "max"
  rowOrder: "hue" | "added";
  rows: { id: string; name: string; h: number }[];  // added rows only
  picks: Pick[];             // in series order
  optimiseSteps: number[];   // default [3, 4.5, 7]
  threshold: number;         // ΔE line shown in the workbench; default CHART_DELTA_E_FLOOR (7)
}
```

The whole state is JSON, then base64url, in `location.hash`, written on change through `history.replaceState`, so
the back button does not walk every slider move. A hash that fails to decode, or whose `v` is not 1, falls back to
the defaults and shows one line: "The link's saved state couldn't be read, so the lab started fresh."

Surfaces offered:

- **Page + card** (`"chart"`, the default): `bgPrimary` and `bgSecondary` together, keeping the lower ratio, exactly
  as the D162 solve and gate measure. Every solve on this surface passes both to `solveL` and keeps the lightness
  that clears both.
- `bgPrimary`, `bgSecondary`, `fillNeutral1`, `fillNeutral2` and `fillNeutral3` on their own, for looking at one
  surface.

**Default picks are Psi's series.** With an empty hash, the picks are the current theme's D162 series as recipes:
`CHART_HUES` in order, each at the level `solveChartSeries` gave it, at its even chroma. A **Reset to Psi's series**
button rebuilds them for the current theme. It's needed because the best levels differ by theme, while a pick
keeps its level when the theme changes.

### 4. Swatch lines

**Rows.** The slot rows come first, built from the current theme's resolved tokens: neutral (hue of `fgPrimary`),
accent (`fillAccent`), success (`fillSuccess`), warning (`fillWarning`) and danger (`fillDanger`). Then come the added
rows. An added row is created from a hue angle, or from a pasted hex or `oklch()`, which takes that colour's hue via
`parseColor`. Added rows can be renamed and removed, and slot rows cannot. All rows sort by hue by default, with a
toggle for added order.

The neutral row's chroma is fixed at the `fgPrimary` chroma of the current theme in every mode, and is left out of
the `"even"` minimum. A near-grey row would otherwise pull every column to almost no chroma.

**Columns.** One per entry in `steps`, solved away from the surface. The header shows each ratio and marks 3:1
(WCAG 1.4.11, graphics) and 4.5:1 (WCAG 1.4.3, text).

**Cells.**

- Normal: the solved colour, with its `oklch()` as the title.
- Chroma reduced (§2): a small corner mark. In `"max"` and `"even"` modes this does not happen, because the chroma
  is taken from what sRGB allows. It appears in fixed-number mode.
- Unreachable (§2): struck through, not clickable. With the default steps this only happens if a step is raised
  above the surface's ceiling.

Clicking a cell creates a pick from that row's hue, that column's step and the grid's chroma mode, names it after the
row, appends it to the series and selects it.

**Pins.** A pin sits above a row at its real contrast against the surface. Its x position is the contrast on a log
scale, between the first and last step.

- **Token pins:** every semantic token in the theme's resolved JSON that is opaque and has `"text"` or `"surface"` in
  its scopes. One with chroma > 0.03 pins on the row whose hue is closest, if that is within 10°. One with chroma
  ≤ 0.03 (`fgPrimary` itself is exactly 0.03) pins on the neutral row. Each is labelled with its name and ratio, e.g. `fgAccent 5.91`. Tokens with alpha
  are not pinned in this version.
- The D162 series are pinned this way, since their scopes include `"surface"`. So the shipped series always show on
  the rails beside your picks.
- **Pick pins:** every pick pins on the closest row within 10° (the same window as token pins), in a distinct style,
  and slides along the row as its target changes.
- **Implicit rows:** a pick whose hue is more than 10° from every slot row and added row gets an implicit row,
  labelled `hue N` like a slot row (not removable, not renamable). Implicit rows within 10° of each other collapse to
  the first. They take part in the grid and the "even" pool like any coloured row, and come and go with the picks, so
  no pick or series is ever hidden for lack of a row.

### 5. The pick panel

Shows the selected pick and has:

- **Sliders** for hue (0–360, step 1), chroma (0–0.37, step 0.001, plus a mode choice of number, max or even) and
  contrast (1–21, on a log track; the stored target snaps to 0.05). They are native `<input type="range">`, styled with `--psi-*` tokens,
  because Psi has no slider.
- **Read-only values:** the solved L, `oklch()`, hex, the contrast against the surface, and the chroma reduced or
  unreachable state.
- **Copy buttons** (`CopyButton`): oklch, hex, recipe (`{ h, target, chroma }`).
- **Name field and Remove button.**

### 6. Chart workbench

The picks are the series, in order.

- **Series rows:** a swatch, the name, the contrast against the surface, pass or fail at 3:1, and buttons to move the
  series up or down.
- **Vision strips:** the series as seen with normal vision and with deuteranopia, protanopia and tritanopia at
  severity 1, using the same culori filters as D162's `closestPair`. Each strip shows the smallest ΔE between any
  two series, measured with `deltaE` from `psi-tokens/generate`, and which pair it is. A strip below `threshold` is
  flagged.
- **Worst case, from the gate's own code:** `closestPair(series)`, shown as "worst ΔE 7.1, series 2 and 4,
  tritanopia". Beside it, the same figure for Psi's shipped series on this theme, so a change can be judged against
  what ships. Below `CHART_DELTA_E_FLOOR` the line reads "under the gate's floor": D162 would fail one of Psi's
  themes there.
- **ΔE matrix:** every pair, at the worst case across the four vision types. The closest pair is highlighted.
- **Sample charts:** a line chart and a bar chart, drawn as plain SVG on the chosen surface, viewable through any of
  the four vision filters. On page + card, each chart is drawn twice, on `bgPrimary` and on `bgSecondary`.
- **Optimise steps:** keeps each series' hue and chroma, searches every assignment of `optimiseSteps` to the series,
  and applies the one with the highest worst-case ΔE, scored with `closestPair`. It is the brute-force search from
  the research note, and the same search `solveChartSeries` runs. The lab keeps its own copy only because
  `solveChartSeries` takes no hue list (see Follow-ups). Ties go to the first assignment in enumeration order, as in
  D162. It is disabled above 8 series (3⁸ = 6,561 assignments), with the note "Past 8 series, colour alone can't keep them apart:
  add labels or patterns."

### 7. Copy out

- **One pick:** see §5.
- **The set**, as two snippets, each beginning with a comment that names the theme, the surface and the worst-case
  ΔE:
  - **Palette anchors**, in the shape of `palettes/default.ts`, resolved for the current theme:
    `teal: { l: 0.512, c: 0.072, h: 200 },`. Chroma rounds down to three decimals and lightness rounds towards
    more contrast (down on light themes, up on dark), then is nudged 0.001 at a time until the hex clears the pick's
    target on every surface, as D162 does, so a pasted anchor never lands under its target.
  - **Recipes**, theme-independent: `{ name: "teal", h: 200, target: 4.5, chroma: 0.072 },`

### 8. Modules

```
apps/colour-lab/src/
  colour/solve.ts      resolveChroma, solvePick, maxChroma (wraps psi-tokens/generate)
  colour/vision.ts     simulate(hex, view), per-view minimum; ΔE and worst case come from psi-tokens/generate
  colour/optimise.ts   optimiseSteps(picks, steps, surfaces, direction), scored with closestPair
  state/types.ts       LabState, Pick, defaults
  state/url.ts         encode, decode
  data/themes.ts       imports resolved JSON per theme; slot rows; token pins
  views/TopBar.tsx  SwatchLines.tsx  PickPanel.tsx  Workbench.tsx  CopyOut.tsx
  App.tsx  main.tsx  lab.css
```

The `colour/`, `state/` and `data/` modules are pure and have no React. The views hold no colour maths.

### 9. Tests

Vitest, picked up by the root `pnpm test`:

- `url`: encode then decode returns the same state. A garbage hash, or one with `v: 2`, decodes to the defaults.
- `solve`: a pick with `fgAccent`'s hue and chroma, solved at a target of 5.91 against light `bgPrimary`, lands
  within 0.005 L of `fgAccent`. Hue 75, chroma 0.15, target 11 on light reports chroma reduced. A target of 19 on
  light reports unreachable.
- `optimise`: `CHART_HUES` at the chroma `solveChartSeries` returns, with `CHART_LEVELS`, on the `"chart"` surface,
  gives the same levels as `solveChartSeries` for light and dark, and a worst-case ΔE within 0.2 of its `worst`
  (7.1 light, 7.8 dark per D162's table).
  D162 measures its rounded, nudged hexes, and the lab the unrounded grid: 0.02 apart on light, 0.14 on dark.
- `defaults`: the default picks for each theme resolve to colours within ΔE 0.5 of that theme's shipped
  `dataSeries1–6`. They aren't identical, because D162 rounds and nudges lightness.
- `themes`: the themes in `data/themes.ts` are exactly the files in `packages/tokens/dist/resolved/`, so a new theme
  cannot be missed.

### 10. Gates

- `pnpm build`, `pnpm lint` and `pnpm test` cover the app. Its stylesheet is checked by the stylelint plugin like
  every `apps/**/*.css`: chrome uses `var(--psi-*)`. Computed swatch colours are inline styles, which the plugin
  does not see. That is intended: they are the data being shown.
- `test:site` and `vr` don't apply: the app is not part of the site or Storybook.
- `check-docs-drift` should be unaffected, since no component, pattern or token count changes. Confirm when the build
  runs.
- No changeset, since no published package changes.

## Out of scope

- Gradients (see Follow-ups).
- Display-P3. Everything is sRGB, matching what the token build ships and gates.
- Pins for tokens with alpha.
- Writing to `packages/tokens/src`.
- Deployment.
- APCA. WCAG 2 stays the measure, as in the token build.

## Follow-ups

To be registered when the PR merges:

- **Gradient tokens**, for promos and landing pages: their own spec, decision, gates and docs.
- **A gradient preview in the colour lab**, once gradient tokens exist: path through OKLab vs OKLCH, and text
  contrast over it.
- **Psi has no slider component.** The lab uses a styled native range input.
- **`solveChartSeries` could take a hue list** (defaulting to `CHART_HUES`). The lab's optimiser would then be a call
  instead of a copy, and trying other hues would run Psi's real solve.

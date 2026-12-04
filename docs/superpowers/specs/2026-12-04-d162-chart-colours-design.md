# Chart colours: six series solved per theme, gated on contrast and on telling them apart, and chart role tokens (D162)

Date: 2026-12-04. Status: **Designed**, on branch `d162-chart-colours`.

Provenance: the ledger arc spec (D59, 2026-08-05) ruled chart components out of
`@handamade/psi-react` and promised a chart token contract instead: a
colour-blind-safe categorical sequence, up and down colours, and gridline and
axis tokens, "in whichever cycle first charts something". 0.44.0 is that
cycle. The charts package follows in 0.45.0 and draws with these tokens.

A consumer incubated the token names and drew its charts with a validated
reference palette: eight series, fixed hex values per light and dark. Measured
the way the chart-colour research note, 2026-12-04,
measures, that palette does not hold up:

| | Light | Dark |
| --- | --- | --- |
| Worst ΔE between neighbouring series, over normal vision and three simulated deficiencies | 7.5 (series 4/5, tritanopia) | 6.1 (series 4/5, tritanopia) |
| Worst ΔE between any two series | 3.4 deuteranopia, 3.5 protanopia | 0.8 protanopia (series 4 and 6, yellow and green) |
| Series below 3:1 on the canvas | 2, 3, 4, 5 | none |

In a stacked bar or a legend, series that are not neighbours in the order sit
side by side, so every pair has to be told apart. The research note shows that
eight series cannot reach that by colour alone, and six can, if their
lightness is placed deliberately rather than kept equal.

D162 was free on 2026-12-04: there is no `### D162` on `origin/main`, no open
PR, and no branch or changeset names it. **Check the number again when the PR
opens.**

## Decisions

### D162: six categorical series, solved per theme from fixed hues; every series at 3:1 or more on every chart surface and every pair told apart under three colour-vision deficiencies, or the build fails; chart role tokens alias existing ones

**1. Six series, hues fixed, lightness solved per theme.**

- **Hues, in series order:** 260 (blue), 25 (red), 155 (green), 75 (amber),
  300 (purple), 200 (teal). Every theme uses these six hues in this order.
- **Surfaces.** A chart sits on the page (`bgPrimary`) or on a Panel or Card
  (`bgSecondary`). A series must clear its contrast level on both, so the solve
  measures against whichever of the two gives the lower ratio.
- **Contrast levels.** Each series takes one of three WCAG 2 contrast levels
  against those surfaces: 3, 4.5 or 7:1. A light theme solves darker, and a dark
  theme solves lighter, with `solveL` (`src/generate/solve.ts`), the solver the
  generator already uses.
- **One chroma for all six ("even chroma").** The chroma is the highest value
  at which every hue can reach every level inside sRGB, on both surfaces. So
  every series carries the same visual weight. Measured on 2026-12-04, it comes
  out at 0.072 (light), 0.083 (dark), 0.073 (Acme) and 0.081 (Ember). The
  palette is muted; part 5 says why that is accepted.
- **Which series takes which level** is searched. All 729 assignments (3⁶) are
  tried, and the build keeps the one with the largest worst-case ΔE (part 2).
  Ties go to the first assignment in enumeration order, so the result is
  deterministic. A dark canvas reverses which hues read as heavy, so the
  assignment differs between themes. That is why it is solved per theme and not
  fixed once.
- **Rounding:** lightness and chroma to 4 decimals, towards more contrast:
  lightness down when solving darker and up when solving lighter, chroma down.
  3:1 on both surfaces is guaranteed: after rounding, lightness is nudged
  0.0001 at a time towards more contrast until every surface clears it. 4.5 and
  7 are placement targets, which 8-bit rounding can miss by about 0.02. Hue as
  given.

Measured with this method on 2026-12-04, against both surfaces:

| Theme | Chroma | Worst ΔE | Series 1–6 |
| --- | --- | --- | --- |
| light | 0.072 | 7.1 | `#395078` `#75423e` `#639474` `#86673c` `#9282b2` `#2e777b` |
| dark | 0.083 | 7.8 | `#6280b1` `#af6e69` `#74ae88` `#805d27` `#ac98d1` `#006f73` |
| acme | 0.073 | 7.3 | `#3a527a` `#77433f` `#477859` `#a78659` `#776795` `#4e979a` |
| ember | 0.081 | 7.8 | `#5e7baa` `#a86a64` `#6fa783` `#7a5925` `#a593c9` `#006a6e` |

The build produces these values. The table records what it should produce, and
a test pins the light and dark rows.

**2. The gate.** It runs in the token build, next to the AA gate, for every
theme: the base themes, the customer themes, and a theme the `theme` tool
generates.

- **Contrast:** every series is at 3:1 or more against `bgPrimary` and against
  `bgSecondary`. This is WCAG 1.4.11's ratio for graphical objects.
- **Telling series apart:** the smallest ΔE between any two of the six series
  is at least **7**. ΔE is the OKLab distance × 100. It is measured four times,
  with normal vision and with protanopia, deuteranopia and tritanopia simulated
  by culori's `filterDeficiencyProt`, `filterDeficiencyDeuter` and
  `filterDeficiencyTrit` at severity 1. All four themes clear it, at 7.1 to 7.8.
- **A series under 3:1 fails the build for every theme**, with the theme, the
  series and the measured value in the message. A theme whose canvas leaves no
  solution, where a hue cannot reach a level in sRGB, fails the same way. For a
  consumer theme (`buildThemeCss`) this is a `ThemeGateError` that names the
  theme, carries `chartFailures` and keeps the theme's AA failures beside them.
- **The ΔE floor fails the build for Psi's shipped themes** (light, dark, acme,
  ember). A consumer theme (`buildThemeCss`) or a generated one (`deriveTheme`,
  and so the `theme` tool) whose best solve lands under ΔE 7 still builds: it
  ships that best solve with a warning naming the closest pair
  (`dataSeriesA` and `dataSeriesB`), the view and the value. Such canvases
  exist and built on 0.43: a plain `#ffffff` page with a `#e5e7eb` Panel is
  ΔE 6.9 under tritanopia. The solve returns its closest pair and each caller
  decides.
- The series are scoped to fills, strokes and borders, never text, so the text
  contrast matrix does not pair them. This gate is theirs.

**3. Tokens.**

- **Semantic, per theme:** `dataSeries1` … `dataSeries6`, which become
  `--psi-data-series1` … `--psi-data-series6`. Each is an absolute OKLCH value,
  `token({ from: ref.bgPrimary, l: set(L), c: set(C), h: set(H), scopes })`,
  written into the theme by the solve. Scopes:
  `["surface", "border", "fill", "stroke"]`.
- **How the solve reaches a theme.** One function solves a theme's series from
  its resolved `bgPrimary` and `bgSecondary` and its scheme. The build, the
  customer-theme assembly and the theme generator all call it, so no theme can
  skip it.
- **The chart component family, `--psi-chart-*`**, in the component registry.
  Every token names a theme colour, so D139 declares it again on every
  `[data-psi-theme]` element, and a dark section of a page gets dark chart
  colours.

| Token | Value |
| --- | --- |
| `--psi-chart-series-1` … `-6` | `var(--psi-data-series1)` … `var(--psi-data-series6)` |
| `--psi-chart-muted` | `var(--psi-fg-tertiary)`: de-emphasised and comparison marks |
| `--psi-chart-axis` | `var(--psi-fg-secondary)`: tick labels |
| `--psi-chart-grid` | `var(--psi-border-faint)` |
| `--psi-chart-baseline` | `var(--psi-border-neutral)`: the zero line, a crosshair |
| `--psi-chart-surface` | `var(--psi-bg-primary)`: the ring around a dot, a hollow mark |
| `--psi-chart-up` | `var(--psi-fg-success)` |
| `--psi-chart-down` | `var(--psi-fg-danger)` |
| `--psi-chart-warning` | `var(--psi-fg-warning)` |

- **Up and down reuse success and danger.** The research note measured the
  pair as distinguishable under simulation (light ΔE 28.5 normal, 10.5
  deuteranopia; dark 30.6 and 7.6). It is still red against green, so the docs
  require a sign or an arrow beside the colour (WCAG 1.4.1).
- **No series 7 or 8.** The names `--psi-chart-series-7` and `-8`, which the
  incubated set had, do not exist. A chart with more than six categories groups
  the rest as "Other" in `--psi-chart-muted`, or labels its marks directly.

**4. Outputs and docs.**

- **DTCG:** the six series under `color.data`, like the other colour groups.
- **Resolved JSON:** the series appear with the other semantic tokens, with
  their formula.
- **The `theme` tool:** a generated theme carries its six series. If the gate
  fails, it reports why rather than returning a theme.
- **Docs:** a Charts section on the Color token page, and a `charts` entry in
  `guidance.ts`, so the MCP serves it:
  - Use the series in order, 1 to 6. Never use a series to mean good, bad or
    warning; use `--psi-chart-up`, `-down` and `-warning`, each with a sign or
    an arrow.
  - Past six categories, group the rest as "Other" in `--psi-chart-muted`, or
    label marks directly.
  - Every series clears 3:1 on the page and on a Panel or Card. On any other
    surface, check it yourself.
  - What the gate guarantees, in one sentence each.

**5. What D162 accepts.**

- **A muted palette.** Even chroma across six hues and three contrast levels
  lands near 0.08. Livelier colour would need chroma per hue, which gives up
  equal visual weight, or a Display-P3 layer, which Psi's VR, rendered in sRGB
  on Linux, could never test. Both are out of scope.
- **The incubated values change.** A consumer drawing with the reference
  palette moves to these six, and to six series instead of eight. Nothing
  published changes: Psi has never shipped a chart token.

**6. Release.**

- A minor bump for `@handamade/psi-tokens`. Every token is new, so nothing is
  breaking, and no `Changed in` note is needed. That holds for consumer
  themes too: one whose canvas cannot keep every pair ΔE 7 apart builds with a
  warning rather than failing, so every theme that built on 0.43 still builds,
  unless no series can reach 3:1 on its surfaces at all.
- `@handamade/psi-react` does not change. No story renders a chart, so no VR
  baseline changes.

## What changes

| File | Change |
| --- | --- |
| `packages/tokens/src/generate/chart-series.ts` | new: the hues, the levels, the even-chroma search, the assignment search, and the ΔE measure |
| `packages/tokens/src/generate/solve.ts` | `solveL` measures against more than one surface (the lower ratio), or a wrapper does |
| `packages/tokens/src/themes/*`, `src/themes/customers/index.ts`, the generator's theme assembly | each theme gains `dataSeries1`–`6` from the solve |
| `packages/tokens/src/components/chart.ts`, `registry.ts` | the `chart` family |
| `packages/tokens/src/theme/gate.ts` (or beside the AA gate in the build) | the chart gate |
| `packages/tokens/scripts/emit-dtcg.ts` | the `data` colour group |
| `packages/tokens/src/guidance.ts` | the `charts` entry |
| `packages/docs/src/markdown.ts`, `apps/site/src/pages/docs/tokens/[group].astro` | the Charts section on the Color page |
| `packages/mcp` | the `theme` tool reports the series and a gate failure |
| `.changeset/d162-chart-colours.md` | minor for tokens |
| `CLAUDE.md` | the decision range becomes D1–D162 |

## Testing

- **The solve:**
  - The light and dark series equal the table in part 1.
  - Running it twice gives the same result.
  - A canvas with no solution makes it throw, naming the hue and the level.
- **The gate:**
  - It passes for all four themes.
  - It fails for a hand-made series set with two identical colours, and for a
    series below 3:1. Each message names the pair or the series.
- **The family:** each `--psi-chart-*` token aliases what part 3 says, and is
  declared under `:where(:root, [data-psi-theme])`.
- **The generator:** a theme generated from a brand vector carries six series
  and passes the gate.
- **DTCG and resolved JSON:** the series appear under `color.data` and with the
  semantic tokens.
- **Docs:** `check-docs-drift` and `test:site` cover the new section.

## Not in scope

- **More than six series**, by colour alone. Part 3 says what a chart does
  instead.
- **An identity palette**, where any two colours may sit side by side, with
  text on solid fills. It needs its own gate and is a request of its own.
- **Sequential and diverging ramps**, for heatmaps and for one series' shades.
  The research note's tonal-scale method fits them, but nothing needs them yet.
- **Display-P3 and per-hue chroma.** See part 5.
- **APCA.** WCAG 2 stays the gate. An APCA reading could later be added as a
  report.
- **Chart components.** These are the 0.45.0 charts package.

## Follow-ups

- Figma, at the 0.44.0 release: the six series per theme and the chart role
  tokens as variables (D144).
- The charts package (0.45.0) draws with `--psi-chart-*` only.

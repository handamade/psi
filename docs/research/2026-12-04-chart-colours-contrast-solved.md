# Chart colours: what a contrast-solved palette gives Psi

Research input for the 0.44.0 chart-colours spec. This note claims no decision
number; the spec that acts on it does.

**Acted on by D162** (`docs/superpowers/specs/2026-12-04-d162-chart-colours-design.md`,
#238). D162 kept this note's six hues, levels and search. It solves against `bgPrimary`
and `bgSecondary` together, keeping the lower ratio, where this note measured against
`bgPrimary` alone. So the figures differ slightly: light's worst ΔE is 7.1 there and
7.2 here, and dark's chroma is 0.083 there and 0.080 here. D162's spec has the shipped
values. The lab that explores them
is D163.

## Why now

The ledger arc spec (2026-08-05) ruled chart components out permanently and
promised a **chart token contract** instead: a colourblind-safe categorical
sequence, semantic up/down colours, gridline and axis tokens, "delivered in
whichever cycle first charts something". 0.44.0 is that cycle. No spec for it
exists yet.

Three OKLCH tools were reviewed on 2026-12-04: oklch.com (picker and converter),
oklch.fyi (explainer, palette and gamut tools) and Evil Martians' Harmonizer.
The first two describe things Psi already does: OKLCH formulas, per-hue chroma
caps for sRGB (D39), and a ΔE warning when clamping moves a colour (D19). Only
Harmonizer has a method Psi lacks, and it bears directly on chart colours.

## What Harmonizer does

Harmonizer builds tonal scales, one per hue, with three rules:

1. **Each level has a contrast target, not a lightness.** In the reviewed
   config the nine levels target APCA Lc 100 / 90 / 77 / 65 / 51 / 65 / 77 /
   90 / 100. The first half is measured against a dark background, the second
   against a light one.
2. **Lightness is solved per hue** to hit that target. Level 5 lands at
   L 72.4% for hue 20, 70.7% for hue 90, 68.3% for hue 180 and 70.4% for
   hue 250. The same OKLCH lightness does not give the same contrast, so
   giving every hue one L leaves the colours unevenly legible.
3. **Chroma is set per level, shared across hues** ("even chroma"), and limited
   by the hue with the least room. The config used 0.02 / 0.05 / 0.08 / 0.12 /
   0.17 / 0.14 / 0.12 / 0.10 / 0.07. A "max chroma" mode lets each hue go as
   far as its own gamut allows. Swatches that need Display-P3 are flagged.

The result: every hue at a given level carries the same visual weight.

## What Psi already has

- `solveL` in `packages/tokens/src/generate/solve.ts` binary-searches lightness
  until a WCAG ratio is met against a canvas. That is rule 2.
- `derive.ts` cuts chroma and solves again when a target can't be reached.
  That is rule 3 applied one token at a time.
- The token build fails on any WCAG AA failure (`contrast-matrix.ts`), and
  `nonTextPairs` already applies the WCAG 1.4.11 3:1 rule to graphical objects.

So Psi can build a contrast-solved palette for every theme, including derived
customer themes, without new colour code. The question is which rule to solve
for.

## What the prototype measured

A throwaway script (appendix) used Psi's own `culori` and the same
`solveL` algorithm. It solved chart series against each theme's
`bgPrimary`, with WCAG 2 as the contrast measure, since that is Psi's gate.
Distinguishability is the smallest OKLab ΔE (×100) between any two series. It
was measured with normal vision and with deuteranopia, protanopia and
tritanopia simulated (culori's `filterDeficiency*` at severity 1). For scale:
about 2 is a barely visible difference when two swatches sit side by side.

### 1. Equal contrast is the wrong rule for categorical series

With eight hues (260, 25, 155, 75, 300, 200, 340, 120), every series solved to
exactly 3:1, and one even chroma in sRGB:

| Canvas | Even chroma | Smallest ΔE, normal | deuteranopia | protanopia | tritanopia |
|---|---|---|---|---|---|
| light `#eceff2` | 0.106 | 6.4 (155/120) | 1.6 (75/120) | 1.7 (260/300) | 3.2 |
| dark `#080c0f` | 0.080 | 4.8 (155/120) | 1.3 (75/120) | 1.3 (260/300) | 2.4 |
| acme `#f5f1ea` | 0.107 | 6.4 | 1.6 | 1.7 | 3.3 |
| ember `#0c0a09` | 0.080 | 4.8 | 1.3 | 1.2 | 2.4 |

All series pass 3:1, and they look balanced. But once every series has the
same lightness, hue is all that tells them apart. Under red-green colour
blindness, yellow/green and blue/purple pairs become indistinguishable. Equal
contrast is what a tonal scale needs. A categorical sequence needs the
opposite: series must differ in lightness on purpose.

### 2. Lightness steps fix it for six series, not for eight

The same method, but each hue may take one of three contrast levels (3, 4.5 or
7:1). A brute-force search picks the assignment that maximises the worst ΔE
across all four vision simulations:

| Series | Canvas | Even chroma | All at 3:1, worst ΔE | Best assignment, worst ΔE |
|---|---|---|---|---|
| 6 | light | 0.072 | 1.1 | **7.2** |
| 6 | dark | 0.080 | 1.3 | **7.8** |
| 8 | light | 0.072 | 1.1 | 3.9 |
| 8 | dark | 0.080 | 1.3 | 4.3 |

Six series become distinguishable for every simulated vision type, with every
series still clearing 3:1. Eight do not get there by colour alone. The best six
for light were 260@7, 25@7, 155@3, 75@4.5, 300@3, 200@4.5. Dark needs a
different assignment, because a dark canvas reverses which hues read as heavy.
So the assignment must be solved per theme, not fixed once.

A first attempt that simply alternated 3:1 and 6:1 by hue order did worse than
the flat palette: neighbours that confuse under colour blindness (75/120,
260/300) got the same level. The assignment has to be searched against a
colour-blindness check, not picked by pattern.

### 3. Even chroma gets low

When every hue has to fit sRGB at every contrast level, even chroma drops to
0.072–0.080. That gives a muted, slate-like palette. Two ways out:

- **Max chroma per hue** (Harmonizer's other mode). Livelier, but the series no
  longer carry equal visual weight. The colour-blindness check still applies.
- **A Display-P3 layer.** In the 3:1-only light case, even chroma rises from
  0.106 in sRGB to 0.142 in P3, and normal-vision ΔE from 6.4 to 8.6. It
  would ship as `@media (color-gamut: p3)` overrides, with sRGB as the base.
  Costs: the contrast gate must measure both versions, and VR baselines render
  sRGB on Linux, so the P3 version would never be tested visually. Charts are
  the one place in Psi where P3 would pay off, if it ever does.

### 4. It works per theme

Results for acme and ember are almost identical to light and dark, because
only the canvas matters. Chart colours can follow the same pattern as the
derived text tokens: fixed hue angles, lightness solved from the theme's
canvas at build time. A brand gets a valid chart palette without hand-tuning.

### 5. Up/down can reuse success/danger

| Theme | fgSuccess / fgDanger | ΔE normal | deuteranopia | protanopia |
|---|---|---|---|---|
| light | `#00703e` / `#b1001b` | 28.5 | 10.5 | 28.6 |
| dark | `#00cf77` / `#ff847d` | 30.6 | 7.6 | 10.9 |

Both pairs remain distinguishable under simulation, so semantic up/down can
reference the existing status tokens rather than add new colours. Up/down is
still red against green, so guidance should require a sign or arrow as well
(WCAG 1.4.1).

## Suggested shape for the spec

These are suggestions. The spec decides.

- **Categorical sequence:** six series. Hue angles are fixed. Each theme's
  build solves lightness to one of a small set of contrast levels, all ≥ 3:1
  against the canvas. The level assignment is searched at build time to
  maximise the worst ΔE under colour-blindness simulation.
- **A new gate next to the AA gate:** every series ≥ 3:1 on every surface a
  chart can sit on, and worst-case ΔE across the four vision simulations at or
  above a threshold the spec sets. 7.2 and 7.8 above show what six series can
  reach.
- **Sequential ramps** (heatmaps, emphasis of one series): this is Harmonizer's
  method as it stands, with fixed contrast steps and lightness solved per hue.
- **Up/down:** reference `fgSuccess` / `fgDanger`; guidance requires a
  non-colour cue.
- **Gridline and axis:** `fgPrimary` at an alpha, the same way the border
  tokens are built. Unrelated to this method.
- **Guidance:** past six series, or anywhere colour carries meaning, require
  direct labels or patterns (WCAG 1.4.1). Colour alone does not scale past six.

## Open questions for the spec

1. **Which hues.** A fixed set, or offsets from the theme's accent hue? If the
   accent is one of the series, does series 1 read as "the accent"?
2. **Which surfaces.** The prototype solved against `bgPrimary` only. Charts
   also sit on `bgSecondary` and on fills such as `fillNeutral1` (light
   `#f6f9fc`, `#f2f4f6`), so the solve has to clear the least favourable
   surface.
3. **Even or max chroma**, and whether P3 is in scope at all.
4. **APCA.** Harmonizer uses it. Psi should keep WCAG 2 as the gate, because
   that is the standard people are held to. An APCA reading could be added as a
   report only.
5. **Threshold value** for the colour-blindness gate, and which simulation
   model and severity it uses.

## Appendix: the prototype

Run from `packages/tokens` so it uses the repo's `culori`:
`node probe.cjs "$PWD"`. It reproduces the table in finding 2 exactly. For
finding 1's even chroma and worst case, set `TARGETS = [3]`, use the
eight-hue list and add the acme and ember canvases. The per-vision columns
come from logging each simulation separately instead of taking the minimum. For the P3 figure, swap `displayable` for
`inGamut("p3")`.

```js
const c = require(require.resolve("culori", { paths: [process.argv[2]] }));
const { wcagContrast, formatHex, clampChroma, displayable, converter,
  filterDeficiencyDeuter, filterDeficiencyProt, filterDeficiencyTrit } = c;
const lab = converter("oklab");
const hexFor = (l, ch, h) => formatHex(clampChroma({ mode: "oklch", l, c: ch, h }, "oklch"));

// Same algorithm as packages/tokens/src/generate/solve.ts
function solveL(ch, h, bg, t, dir) {
  const e = dir === "darker" ? 0 : 1;
  if (wcagContrast(hexFor(e, ch, h), bg) < t) return null;
  let lo = e, hi = 1 - e, b = e;
  for (let i = 0; i < 28; i++) {
    const m = (lo + hi) / 2;
    if (wcagContrast(hexFor(m, ch, h), bg) >= t) { b = m; lo = m; } else hi = m;
  }
  return b;
}

const dE = (a, b) => { const A = lab(a), B = lab(b);
  return 100 * Math.hypot(A.l - B.l, A.a - B.a, A.b - B.b); };
const sims = [(x) => x, filterDeficiencyDeuter(1), filterDeficiencyProt(1), filterDeficiencyTrit(1)];
const worst = (cols) => Math.min(...sims.map((f) => {
  let m = Infinity;
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++)
    m = Math.min(m, dE(f(cols[i]), f(cols[j])));
  return m;
}));

const TARGETS = [3, 4.5, 7];
function run(name, bg, dir, HUES) {
  // Even chroma: highest c where every hue at every target solves inside sRGB
  let lo = 0, hi = 0.37;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    const ok = HUES.every((h) => TARGETS.every((t) => {
      const L = solveL(m, h, bg, t, dir);
      return L !== null && displayable({ mode: "oklch", l: L, c: m, h });
    }));
    ok ? (lo = m) : (hi = m);
  }
  const grid = HUES.map((h) => TARGETS.map((t) => ({ mode: "oklch", l: solveL(lo, h, bg, t, dir), c: lo, h })));
  // Brute-force the level assignment that maximises the worst-case ΔE
  let best = { v: -1 };
  for (let k = 0; k < 3 ** HUES.length; k++) {
    let x = k; const a = [];
    for (let i = 0; i < HUES.length; i++) { a.push(x % 3); x = Math.floor(x / 3); }
    const v = worst(a.map((t, i) => grid[i][t]));
    if (v > best.v) best = { v, a };
  }
  console.log(name, HUES.length, lo.toFixed(3), worst(grid.map((g) => g[0])).toFixed(1), best.v.toFixed(1),
    best.a.map((t, i) => `${HUES[i]}@${TARGETS[t]} ${formatHex(grid[i][t])}`).join(", "));
}

for (const H of [[260, 25, 155, 75, 300, 200], [260, 25, 155, 75, 300, 200, 340, 120]])
  for (const [n, bg, d] of [["light", "#eceff2", "darker"], ["dark", "#080c0f", "lighter"]]) run(n, bg, d, H);
```

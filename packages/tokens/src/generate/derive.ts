import {
  alertTextPairs,
  checkContrast,
  componentLabelPairs,
  describeBackground,
  nonTextPairs,
  wcagAAPairs,
  type ContrastResult,
} from "../contrast-matrix.js";
import { resolve, type ResolvedTheme } from "../dsl/resolver.js";
import { cap, ref, set, slot, token } from "../dsl/builders.js";
import type { Palette, PaletteEntry, SlotMap, ThemeDef, TokenDef } from "../dsl/types.js";
import { darkTheme } from "../themes/dark.js";
import { lightTheme } from "../themes/light.js";
import {
  assembleCustomerTheme,
  assembleTrialTheme,
  type CustomerTheme,
} from "../themes/customers/index.js";
import { buildBrandPalette } from "./palette.js";
import { CHART_SERIES_NAMES, chartFloorWarning, closestPair } from "./chart-series.js";
import { checkDirection, DECLARED_PRESETS, describeDirection, directionSourceVar, DIRECTION_TOKENS } from "../direction.js";
import { dangerLabelOverride } from "../emit/danger-label.js";
import { checkGradients, GRADIENT_NAMES, gradientStopsCSS } from "../gradients.js";
import { ownColorFormulas, tintParts } from "./own-colors.js";
import { contrastOf, hexFor, solveL } from "./solve.js";
import type { BrandVector } from "./types.js";

/** The solver cannot bring a colour to its WCAG AA minimum, as opposed to a
 * bug in it (D205): a caller can show this one to the person who chose it. */
export class ContrastSolveError extends Error {}

export interface DerivedTheme {
  mode: "light" | "dark";
  customerTheme: CustomerTheme;
  resolved: ResolvedTheme;
  customProperties: Record<string, string>;
  /** Non-fatal warnings, the same channel buildThemeCss returns: chart series
   * whose closest pair is under ΔE 7 (D162) ship with one naming the pair, the
   * view and the value, and so do the market's colours (D194). */
  warnings: string[];
}

export interface DerivedPair {
  vector: BrandVector;
  light: DerivedTheme;
  dark: DerivedTheme;
}

/** camelCase token name → --psi-kebab-case custom property. */
function cssName(token: string): string {
  return `--psi-${token.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
}

/** The channels of `hex` with an exact alpha. checkContrast composites
 * tok.hex (gamut-clamped, 8-bit per channel) with the unrounded alpha, so
 * this is the only form that renders precisely what was validated. hex8
 * cannot: it quantizes alpha to 1/255, which moves the composited result a
 * full channel step and drops near-threshold pairs below 4.5 (measured: 384
 * of 1225 sampled prompts had a pair render under AA with hex8). Deliberately
 * not `oklch(l c h / a)` either — the browser would recompute RGB from OKLCH
 * and could land a bit away from `formatHex`'s own rounding, reintroducing
 * the same class of mismatch between what was validated and what renders. */
function withAlpha(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
}

/**
 * The gate, and it must be the SAME set `scripts/build.ts` runs over every
 * committed theme: `[...wcagAAPairs, ...componentLabelPairs, ...nonTextPairs, ...alertTextPairs]`,
 * 115 pairs (101 until D207's links and errors in an alert; 87 until D197's accent labels and secondary text on tints; 85 until D191's `fillAccent` on both surfaces; 81 until D175's `borderFocus` on the four alert fills; 61 until
 * D173's status labels and shapes on their tags; 49 until
 * D162's six chart series on both surfaces; 33 until D106, 38 until D120, 40 until D122, 46 until D119's
 * fgAccent on bgSecondary, 47 until D146's `borderFocus` on both surfaces; D62
 * and D86 had grown it). The thirty-eight non-text pairs (D106, D120, D122,
 * D146, D162, D173, D175, D191) are not solved here: `borderControl`, `borderControlHover`,
 * `fillControl` and `fillControlHover` are fixed alphas of `fgPrimary`, and the
 * sweep test proves they hold; `borderFocus` needs no solving because it
 * aliases `fgAccent`, already gated at 4.5 on both surfaces (the sweep test
 * covers the four alert fills), nor `fillAccent`, whose lightness
 * `buildBrandPalette` sets; the twelve chart
 * series pairs are solved by `assembleCustomerTheme`, in `chart-series.ts`. Nor
 * are the `fg{Status}OnTint` and `fgAccentOnTint` pairs, nor `fgSecondary` on a
 * tint (D173, D197): `mergeCustomerTheme` moves a colour that fails, in
 * `on-tint.ts`, and the sweep test proves every derived theme passes.
 *
 * Checking only `wcagAAPairs` (28) is what let "a theme derived from any
 * prompt clears the AA matrix by construction" ship false a third time. The
 * five-pair delta is `componentLabelPairs` — solid variant labels on their
 * fills — and the first of them, `fgOnAccent` on `fillAccent`, sat right at
 * the threshold: `bold calm app` (hue 146, `vivid`) rendered it at 4.4979:1 in
 * BOTH modes while the console printed "zero failures — by construction", and
 * the `customers/bold-calm-app.ts` that prompt emitted threw in `pnpm build`,
 * which had been checking all 33 the whole time.
 *
 * `buildBrandPalette` is what makes the extra five pass by construction (see
 * `accentLightness` there for why the fix has to be upstream of this loop
 * rather than another escalating target inside it).
 */
const AA_MATRIX = [...wcagAAPairs, ...componentLabelPairs, ...nonTextPairs, ...alertTextPairs];

const BASE_TARGET = 4.5;
const TARGET_ESCALATION = 0.1;
const MAX_OUTER_ATTEMPTS = 40;

/** The four text tokens this function solves, mapped to the palette slot
 * their colour anchors on. The second element is the SLOT name ("accent"),
 * not the palette key ("brandAccent") — `slot.accent` is what a TokenDef
 * sources from, while the anchor is looked up through `slots` to reach the
 * palette entry. */
const TEXT_TOKENS = [
  ["fgAccent", "accent"],
  ["fgSuccess", "success"],
  ["fgWarning", "warning"],
  ["fgDanger", "danger"],
] as const;

/** bg token name → the text token whose colour it derives from (light.ts /
 * dark.ts: `fillTintAccent: token({ from: ref.fgAccent, ... })`, etc). Lets
 * the escalation loop trace a failing pair like `{ fg: "fgPrimary", bg:
 * "fillTintAccent" }` (the D62 selected-row pair) back to the token that
 * actually controls it, even though that token appears nowhere in the pair
 * itself. A brand with colours of its own has tints that no text token moves
 * (D236, own-colors.ts): there a failure on a tint is cured by its text alone. */
const TINT_SOURCE: Readonly<Record<string, string>> = {
  fillTintAccent: "fgAccent",
  fillTintSuccess: "fgSuccess",
  fillTintWarning: "fgWarning",
  fillTintDanger: "fgDanger",
};

/**
 * Per-hue overrides that keep the AA matrix clean, in exactly the shape acme
 * carries by hand (`acmeOverrides`). Text tokens force their own L in the base
 * themes, so the free variables here are that L and the chroma cap.
 *
 * Solving each text token to exactly 4.5:1 against the canvas is not enough:
 * `wcagAAPairs` also gates the SAME foreground against its own tint fill
 * (`fillTintAccent` etc.) — canvas tinted 12–15% toward the very colour being
 * tested — and, for the status tokens, against `bgSecondary`. Both are
 * strictly harder than plain canvas contrast (the tint background is closer
 * in colour to the foreground than the canvas is), so a token solved to land
 * exactly on the canvas threshold lands *under* AA on those pairs — this is
 * what the initial `it.each` sweep caught (5 prompts, both text-on-canvas and
 * text-on-tint failures, e.g. `fgAccent/fillTintAccent 3.88<4.5`).
 *
 * The accept/reject gate for the whole function is the FULL `AA_MATRIX`
 * sweep against the real resolved theme, not a per-token subset: a per-token
 * filter (`p.fg === name`) is blind to cross pairs whose `bg` a token
 * controls indirectly but whose `fg` is something else — e.g. `{ fg:
 * "fgPrimary", bg: "fillTintAccent" }` (D62) is only visible once
 * `fillTintAccent`'s own dependency on `fgAccent` is traced via
 * `TINT_SOURCE`. Solving each token in isolation and declaring victory once
 * IT is happy would leave that pair free to fail with no one watching. Each
 * outer pass solves all four tokens at their current targets, resolves the
 * real theme, and checks every pair in `wcagAAPairs`; any failure escalates
 * the target of whichever token owns it (traced through `TINT_SOURCE` when
 * the failure isn't already `fg === token`) and the whole thing is retried.
 * The loop cannot return successfully while any pair in the matrix fails —
 * it either converges within `MAX_OUTER_ATTEMPTS` or throws.
 *
 * `own` is what the member takes in place of Psi's formulas (D236), so the text
 * is solved on the surfaces and tints it will really stand on.
 */
function solveOverrides(palette: Palette, slots: SlotMap, mode: "light" | "dark", own: ThemeDef): ThemeDef {
  const canvas = palette[slots.canvas]!;
  const canvasHex = hexFor(canvas.l, canvas.c, canvas.h);
  const direction = mode === "light" ? "darker" : "lighter";

  // Solve a single text token's L/chroma against a given canvas-contrast
  // target. Reduces chroma and re-solves when the target is unreachable at
  // the anchor's own chroma — exactly what acme's hand-tuned caps
  // (`acmeOverrides`) do by hand. Reading `.cleared` is not optional:
  // `solveL` returns its most legible available value when it gives up, so
  // ignoring the flag would ship a below-AA colour that looks like a solved
  // one.
  function solveOne(slotName: string, target: number): TokenDef {
    const anchor = palette[slots[slotName as keyof SlotMap]]!;
    let c = anchor.c;
    let solved = solveL({ c, h: anchor.h, against: canvasHex, target, direction });
    while (!solved.cleared && c > 0) {
      c = Math.max(0, c - 0.008);
      solved = solveL({ c, h: anchor.h, against: canvasHex, target, direction });
    }
    if (!solved.cleared) {
      throw new ContrastSolveError(
        `solveOverrides: ${slotName} cannot clear ${target}:1 against ${canvasHex} at any chroma`,
      );
    }
    // Deliberately NO `scopes`. `assembleCustomerTheme` inherits the base
    // token's scopes when an override declares none (D46), and the base
    // declarations are not uniform: `fgDanger` is `["text", "border"]` in both
    // light.ts and dark.ts, while the other three are `["text"]`. Hardcoding
    // `["text"]` here silently narrowed fgDanger — invisible in-memory (the
    // console never runs the scope gate) but fatal in the token build, which
    // rejects the emitted `customers/<name>.ts` with
    // `Scope drift for token "fgDanger": light declares ["text","border"],
    // <name> declares ["text"]` before the contrast gate is even reached.
    return token({
      from: slot[slotName],
      l: set(Number(solved.l.toFixed(4))),
      c: cap(Number(c.toFixed(4))),
    });
  }

  const targets: Record<string, number> = {};
  for (const [name] of TEXT_TOKENS) targets[name] = BASE_TARGET;

  let overrides: ThemeDef = {};
  let lastFailures: string[] = [];

  for (let outer = 0; outer < MAX_OUTER_ATTEMPTS; outer++) {
    overrides = {};
    for (const [name, slotName] of TEXT_TOKENS) {
      overrides[name] = solveOne(slotName, targets[name]!);
    }

    const trialResolved = resolve(
      assembleTrialTheme({ palette, slots, base: mode, overrides: { ...overrides, ...own } }),
      palette,
      slots,
    );
    const failures = checkContrast(trialResolved, AA_MATRIX).filter((r) => !r.pass);
    if (failures.length === 0) {
      lastFailures = [];
      break;
    }

    lastFailures = failures.map((f) => `${f.fg}/${describeBackground(f)} ${f.ratio}<${f.minRatio}`);

    let escalatedAny = false;
    for (const f of failures) {
      const owner = f.fg in targets ? f.fg : TINT_SOURCE[f.bg];
      if (owner !== undefined && owner in targets) {
        targets[owner] = targets[owner]! + TARGET_ESCALATION;
        escalatedAny = true;
      }
    }
    // A failing pair this loop cannot trace to any of the four tokens it
    // controls (fg isn't one of them, bg isn't a tint of one of them) is not
    // something escalating a target will ever fix — retrying would just burn
    // the remaining attempts for no reason, so give up immediately with the
    // specific failures rather than a generic "still fails" after 40 no-op
    // attempts.
    if (!escalatedAny) {
      throw new ContrastSolveError(
        `solveOverrides: failure(s) outside the four solved tokens' control: ${lastFailures.join(", ")}`,
      );
    }
  }

  if (lastFailures.length > 0) {
    throw new ContrastSolveError(
      `solveOverrides: still fails after ${MAX_OUTER_ATTEMPTS} escalations: ${lastFailures.join(", ")}`,
    );
  }

  return overrides;
}

/** The label on an accent too light for white, as `ember` has it (D37). */
const DARK_LABEL: ThemeDef = { fgOnAccent: token({ from: ref.fgStaticBlack, l: set(0.14) }) };
/** What a fill needs to be seen on the page and on a card, and what its label needs. A lightness chosen here
 * has a margin on both, for the rounding of a hex; the brand's own is held to the limits themselves. */
const SEEN = 3.02;
const READ = 4.65;
/** Psi's buttons darken by these when they are hovered and pressed (components/button.ts). White only
 * gains from it; a dark label must still read on the last. */
const PRESSED = 0.08;
const STEP = 0.0025;

/**
 * D236: the accent a member can use, as near to the brand's own as its page allows. Only the lightness
 * moves. A fill that is seen on a light page may be lost on a dark one, so each member fits its own.
 */
function fitAccent(own: PaletteEntry, palette: Palette, slots: SlotMap, mode: "light" | "dark", formulas: ThemeDef): { accent: PaletteEntry; label: ThemeDef } {
  const { bgPrimary, bgSecondary, fgStaticBlack } = { ...(mode === "dark" ? darkTheme : lightTheme), ...formulas };
  const drawn = resolve({ bgPrimary: bgPrimary!, bgSecondary: bgSecondary!, fgStaticBlack: fgStaticBlack!, ...DARK_LABEL }, palette, slots);
  const surfaces = [drawn.bgPrimary!.hex, drawn.bgSecondary!.hex];
  const labelAt = (l: number): ThemeDef | null => {
    const fill = hexFor(l, own.c, own.h);
    const [seen, read] = l === own.l ? [3, 4.5] : [SEEN, READ];
    if (surfaces.some((s) => contrastOf(fill, s) < seen)) return null;
    if (contrastOf(fill, "#ffffff") >= read) return {};
    // With its margin always: the promo gradient, which the label also stands on, goes a little darker still.
    const pressed = hexFor(Math.max(0, l - PRESSED), own.c, own.h);
    return contrastOf(pressed, drawn.fgOnAccent!.hex) >= READ ? DARK_LABEL : null;
  };
  for (let i = 0; i * STEP <= 1; i++) {
    // Rounded before it is measured: a brand's own that just reads 3:1 is kept as it came.
    for (const l of i === 0 ? [own.l] : [own.l - i * STEP, own.l + i * STEP].map((n) => Number(n.toFixed(4)))) {
      const label = l >= 0 && l <= 1 && labelAt(l);
      if (label) return { accent: { ...own, l }, label };
    }
  }
  throw new ContrastSolveError(`fitAccent: no lightness of c ${own.c}, h ${own.h} can be seen and labelled in ${mode}`);
}

function deriveMember(
  v: BrandVector,
  palette: Palette,
  slots: SlotMap,
  mode: "light" | "dark",
  own: ThemeDef,
): DerivedTheme {
  const customerTheme: CustomerTheme = {
    palette,
    slots,
    base: mode,
    overrides: { ...solveOverrides(palette, slots, mode, own), ...own },
    ...(v.fonts ? { fonts: v.fonts } : {}),
    componentOverrides: { "control-radius": `var(--psi-radius-${v.radius})` },
  };

  const theme = assembleCustomerTheme(customerTheme);
  // D215: written into the definition, so every way of using it carries it.
  Object.assign(customerTheme.componentOverrides!, dangerLabelOverride(theme, palette, slots));
  const resolved = resolve(theme, palette, slots);
  if ("fillTintAccent" in own) Object.assign(customerTheme.componentOverrides!, tintParts(resolved, withAlpha));
  const direction = checkDirection(theme, palette, slots);

  const customProperties: Record<string, string> = {};
  const write = (property: string, tok: ResolvedTheme[string]) => {
    // tok.hex is always opaque — formatHex discards alpha. Tokens like
    // fillTint* and the scrims carry alpha, and dropping it makes them
    // byte-identical to the token they derive from (e.g. fillTintAccent
    // would render as fgAccent at full strength): checkContrast composites
    // alpha correctly, so the AA sweep would still pass while the shipped
    // custom property renders the guarantee false in the browser. `withAlpha`
    // carries the exact float alpha checkContrast validated against — see its
    // own comment for why hex8 (1/255 alpha quantization) isn't safe here.
    const alpha = tok.oklch.alpha;
    customProperties[property] = alpha === undefined || alpha >= 1 ? tok.hex : withAlpha(tok.hex, alpha);
  };
  // D194: up and down go under each preset's private names. Their public names
  // would outrank the rule in base.css that picks, and hold one preset still.
  const directional: readonly string[] = DIRECTION_TOKENS;
  for (const [name, tok] of Object.entries(resolved)) if (!directional.includes(name)) write(cssName(name), tok);
  for (const preset of DECLARED_PRESETS) {
    const under = direction.find((r) => r.preset === preset)!.resolved;
    for (const name of DIRECTION_TOKENS) write(directionSourceVar(preset, name), under[name]!);
  }
  for (const name of GRADIENT_NAMES) customProperties[`--psi-gradient-${name}`] = gradientStopsCSS(resolved, name);
  for (const [name, value] of Object.entries(customerTheme.componentOverrides ?? {})) {
    customProperties[`--psi-${name}`] = value;
  }

  const warnings: string[] = [];
  const chart = chartFloorWarning(
    mode === "dark" ? `${v.name}-dark` : v.name,
    closestPair(CHART_SERIES_NAMES.map((n) => resolved[n]!.hex)),
  );
  if (chart) warnings.push(chart);
  const brand = mode === "dark" ? `${v.name}-dark` : v.name;
  warnings.push(...direction.flatMap(describeDirection).map((w) => `market colours in "${brand}": ${w}`));

  return { mode, customerTheme, resolved, customProperties, warnings };
}

/**
 * Derive both members of a brand from one vector, each solved to AA
 * independently (D57). The header toggle then selects between them — there is
 * nothing left to recompute.
 */
export function deriveTheme(v: BrandVector): DerivedPair {
  const { palette, lightSlots, darkSlots } = buildBrandPalette(v);
  let slots = darkSlots;
  const formulas = (mode: "light" | "dark") => ownColorFormulas(v.anchors, palette, mode === "dark" ? slots : lightSlots, mode);
  let labels: { light: ThemeDef; dark: ThemeDef } = { light: {}, dark: {} };
  // An ink of its own makes the dark surfaces lighter, and an accent from the hue is held to them too.
  if (v.anchors?.accent || v.anchors?.ink) {
    const own = palette.brandAccent!;
    const light = fitAccent(own, palette, lightSlots, "light", formulas("light"));
    const dark = fitAccent(own, palette, darkSlots, "dark", formulas("dark"));
    palette.brandAccent = light.accent;
    palette.brandAccentDark = dark.accent;
    slots = { ...darkSlots, accent: "brandAccentDark" };
    labels = { light: light.label, dark: dark.label };
  }

  const pair: DerivedPair = {
    vector: v,
    light: deriveMember(v, palette, lightSlots, "light", { ...formulas("light"), ...labels.light }),
    dark: deriveMember(v, palette, slots, "dark", { ...formulas("dark"), ...labels.dark }),
  };

  // Belt and braces: the solver targets the text pairs directly, but the AA
  // matrix covers more than those — including the five `componentLabelPairs`
  // no target inside `solveOverrides` can move, which is exactly why this
  // check runs over `AA_MATRIX` and not the narrower `wcagAAPairs`. A residual
  // failure means a bug in the solver or the palette anchors, not bad input,
  // so surface it loudly in development.
  for (const member of [pair.light, pair.dark]) {
    const failures = [...checkContrast(member.resolved, AA_MATRIX), ...checkGradients(member.resolved)].filter((r) => !r.pass);
    if (failures.length > 0) {
      throw new ContrastSolveError(
        `deriveTheme: ${member.mode} left ${failures.length} AA failure(s): ` +
          failures.map((f) => `${f.fg}/${describeBackground(f)} ${f.ratio}<${f.minRatio}`).join(", "),
      );
    }
  }

  return pair;
}

/** Every gated pair of one derived member, with its ratio — the same matrix
 * deriveTheme checks before it returns. */
export function contrastReport(theme: DerivedTheme): ContrastResult[] {
  return checkContrast(theme.resolved, AA_MATRIX);
}

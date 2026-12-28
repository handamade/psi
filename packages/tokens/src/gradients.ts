/** D234 — gradients that stay clean: three, worked out from a theme's accent
 * and its page, with the text on them measured along the whole way.
 *
 * Two hues are mixed in OKLCH, which keeps the colour in the middle where the
 * usual mix goes grey. A fade into the page is mixed in OKLab: the page is
 * nearly grey, its hue is an accident, and OKLCH would turn through every hue
 * between the two.
 * See docs/superpowers/specs/2026-12-28-d234-gradients-design.md. */
import { clampChroma, displayable, formatHex, interpolate, oklab, rgb } from "culori";
import { belowLimit, compositeHex, type ContrastResult } from "./contrast-matrix.js";
import { cap, delta, ref, set, token } from "./dsl/builders.js";
import { resolve, type ResolvedTheme } from "./dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef, TokenDef } from "./dsl/types.js";
import { unclamped } from "./gamut.js";
import { contrastOf } from "./generate/solve.js";

type Scheme = "light" | "dark";
type Lch = { l: number; c: number; h: number };

export interface Gradient {
  /** The tokens of its two ends. */
  from: string;
  to: string;
  /** CSS degrees: 180 runs down. */
  angle: number;
  /** The space it is mixed in. */
  mix: "oklch" | "oklab";
  /** What it is for, in a sentence. */
  use: string;
  /** What is drawn on it, held to `minRatio` at every point. The first is the
   * colour its utility class sets. */
  marks: readonly { fg: string; minRatio: number }[];
  /** The flat colour the first mark is already held on elsewhere. */
  ground: string;
}

/** What a page draws on a surface of the page's own kind. */
const PAGE_MARKS = [
  { fg: "fgPrimary", minRatio: 4.5 },
  { fg: "fgSecondary", minRatio: 4.5 },
  { fg: "fgAccent", minRatio: 4.5 },
  { fg: "borderFocus", minRatio: 3 },
] as const;

export const GRADIENTS = {
  hero: {
    from: "gradientHeroFrom", to: "gradientHeroTo", angle: 180, mix: "oklab",
    use: "The header of a landing page. It fades into the page, so it has no lower edge.",
    marks: PAGE_MARKS, ground: "bgPrimary",
  },
  promo: {
    from: "gradientPromoFrom", to: "gradientPromoTo", angle: 120, mix: "oklch",
    use: "The one loud surface of a page: an offer, a launch, a last call to act.",
    marks: [{ fg: "fgOnAccent", minRatio: 4.5 }], ground: "fillAccent",
  },
  feature: {
    from: "gradientFeatureFrom", to: "gradientFeatureTo", angle: 120, mix: "oklch",
    use: "A quiet surface that can repeat: a card for a feature, a quote, a plan.",
    marks: PAGE_MARKS, ground: "bgPrimary",
  },
} as const satisfies Record<string, Gradient>;

export type GradientName = keyof typeof GRADIENTS;
export const GRADIENT_NAMES = Object.keys(GRADIENTS) as GradientName[];
/** The tokens of all their ends. */
export const GRADIENT_TOKENS: readonly string[] = GRADIENT_NAMES.flatMap((n) => [GRADIENTS[n].from, GRADIENTS[n].to]);

/** `background` for the ends, and `background-image` for the whole. */
export const GRADIENT_SCOPES = ["surface"] as const;
export const GRADIENT_IMAGE_SCOPES = ["surface", "background-image"] as const;

/** Whether a theme has every end. A definition with only some of the semantic
 * tokens has none to draw. */
export const hasGradients = (theme: Record<string, unknown>): boolean => GRADIENT_TOKENS.every((name) => name in theme);

// ── What a browser draws ──────────────────────────────────────────

/** Points a gradient is measured at. The ends are the first and the last. */
const SAMPLES = 65;
/** Colours a gradient is written as. Each is mixed in the gradient's space, and
 * from one to the next the browser mixes as it does by default. Written as
 * `linear-gradient(in oklch, …)`, WebKit draws a thin rainbow where the hue
 * passes 0, which it does from any red, orange or pink. At 9 no point is more
 * than ΔE 0.7 from the true mix, in any theme. */
const STOPS = 9;

const at = (i: number, count: number) => i / (count - 1);
const points = (count: number) => Array.from({ length: count }, (_, i) => at(i, count));
const css = ({ l, c, h }: Lch) => `oklch(${l} ${c} ${h})`;

/** Colours along the way, as the screen shows them: outside sRGB each channel
 * is cut, as a browser cuts it. */
function along(from: Lch, to: Lch, mix: Gradient["mix"], count: number): string[] {
  const mixAt = interpolate([css(from), css(to)], mix);
  return points(count).map((t) => cut(mixAt(t)));
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
function cut(color: Parameters<typeof rgb>[0]): string {
  const { r, g, b } = rgb(color)!;
  return formatHex({ mode: "rgb", r: clamp01(r), g: clamp01(g), b: clamp01(b) })!;
}

const ends = (resolved: ResolvedTheme, name: GradientName): [Lch, Lch] =>
  [resolved[GRADIENTS[name].from]!.oklch, resolved[GRADIENTS[name].to]!.oklch];

/** A gradient's stops as plain colours. */
export const gradientStops = (resolved: ResolvedTheme, name: GradientName): string[] =>
  along(...ends(resolved, name), GRADIENTS[name].mix, STOPS);

/** Every colour it is measured at. Between two stops a browser mixes in OKLab,
 * or in sRGB if it is older: both are measured. */
export const gradientSamples = (resolved: ResolvedTheme, name: GradientName): string[] =>
  samplesOf(...ends(resolved, name), GRADIENTS[name].mix);

function samplesOf(from: Lch, to: Lch, mix: Gradient["mix"]): string[] {
  const stops = along(from, to, mix, STOPS);
  return ["oklab", "rgb"].flatMap((space) => {
    const between = interpolate(stops, space);
    return points(SAMPLES).map((t) => cut(between(t)));
  });
}

/** The true mix at the same points, for a test to compare with. */
export const gradientMix = (resolved: ResolvedTheme, name: GradientName): string[] =>
  along(...ends(resolved, name), GRADIENTS[name].mix, SAMPLES);

const imageOf = (name: GradientName, colours: readonly string[]) => `linear-gradient(${GRADIENTS[name].angle}deg, ${colours.join(", ")})`;

/** The value of `--psi-gradient-<name>`, made from the two ends where it is
 * used, so it is the same text for every theme. */
export function gradientCSS(name: GradientName): string {
  const [from, to] = [`var(--psi-gradient-${name}-from)`, `var(--psi-gradient-${name}-to)`];
  return imageOf(name, points(STOPS).map((t) =>
    t === 0 ? from : t === 1 ? to : `color-mix(in ${GRADIENTS[name].mix}, ${from}, ${to} ${t * 100}%)`));
}

/** The same with its colours worked out, for where the ends are not there. */
export const gradientStopsCSS = (resolved: ResolvedTheme, name: GradientName): string => imageOf(name, gradientStops(resolved, name));

/** OKLab distance × 100. */
export function distance(a: Parameters<typeof oklab>[0], b: Parameters<typeof oklab>[0]): number {
  const [p, q] = [oklab(a)!, oklab(b)!];
  return 100 * Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
}

/** How far the furthest point outside sRGB is moved to be shown. */
function lost(from: Lch, to: Lch, mix: Gradient["mix"]): number {
  const mixAt = interpolate([css(from), css(to)], mix);
  return Math.max(...points(SAMPLES).map((t) => {
    const color = mixAt(t);
    return displayable(color) ? 0 : distance(color, cut(color));
  }));
}

/** The same for a theme's gradient. */
export const gradientLoss = (resolved: ResolvedTheme, name: GradientName): number =>
  lost(...ends(resolved, name), GRADIENTS[name].mix);

/** The sharpest turn on the way, as the screen shows it: how much the colour's
 * course changes there, in ΔE along the whole gradient. A green on its way to
 * teal has no red until it leaves sRGB's edge, and where the red starts is a
 * line that is seen: 3 to 7 there, 1 or less on a smooth one. */
function sharpest(from: Lch, to: Lch, mix: Gradient["mix"]): number {
  const mixAt = interpolate([css(from), css(to)], mix);
  // Not `cut`, whose whole channel steps are larger than the turn.
  const way = points(SAMPLES).map((t) => {
    const { r, g, b } = rgb(mixAt(t))!;
    return oklab({ mode: "rgb", r: clamp01(r), g: clamp01(g), b: clamp01(b) })!;
  });
  const near = 2;
  return Math.max(...way.slice(near, -near).map((p, i) => {
    const [before, after] = [way[i]!, way[i + 2 * near]!];
    const turn = (key: "l" | "a" | "b") => after[key] - 2 * p[key] + before[key];
    return (100 * Math.hypot(turn("l"), turn("a"), turn("b")) * (SAMPLES - 1)) / near;
  }));
}

/** The same for a theme's gradient. */
export const gradientBend = (resolved: ResolvedTheme, name: GradientName): number =>
  sharpest(...ends(resolved, name), GRADIENTS[name].mix);

// ── The gate ──────────────────────────────────────────────────────

function lowest(resolved: ResolvedTheme, fg: string, colours: readonly string[]): number {
  const { hex, oklch } = resolved[fg]!;
  const alpha = oklch.alpha ?? 1;
  return Math.min(...colours.map((bg) => contrastOf(alpha < 1 ? compositeHex(hex, alpha, bg) : hex, bg)));
}

/** Every mark of every gradient at its worst point: `bg` is the gradient's
 * name, `gradientPromo`. One that misses on the flat colour as well is left to
 * the check of that colour. */
export function checkGradients(resolved: ResolvedTheme): ContrastResult[] {
  if (!hasGradients(resolved)) return [];
  return GRADIENT_NAMES.flatMap((name) => {
    const { marks, ground } = GRADIENTS[name];
    const drawn = gradientSamples(resolved, name);
    return marks
      .filter(({ fg, minRatio }) => lowest(resolved, fg, [resolved[ground]!.hex]) >= minRatio)
      .map(({ fg, minRatio }) => {
        const ratio = lowest(resolved, fg, drawn);
        return { fg, bg: gradientLabel(name), minRatio, ratio: belowLimit(ratio, minRatio, 2), pass: ratio >= minRatio };
      });
  });
}

const gradientLabel = (name: GradientName) => `gradient${name[0]!.toUpperCase()}${name.slice(1)}`;

/** The gradient that a gated pair's background names, if it is one. */
export const gradientOf = (bg: string): GradientName | undefined => GRADIENT_NAMES.find((name) => gradientLabel(name) === bg);

/** Each gradient for a tool that reads values, not CSS. */
export function describeGradients(resolved: ResolvedTheme): { gradients?: Record<string, unknown> } {
  if (!hasGradients(resolved)) return {};
  const checked = checkGradients(resolved);
  return {
    gradients: Object.fromEntries(GRADIENT_NAMES.map((name) => {
      const { angle, mix, use, marks } = GRADIENTS[name];
      return [name, {
        token: `--psi-gradient-${name}`,
        class: `psi-gradient-${name}`,
        use,
        angle,
        mix,
        text: marks[0].fg,
        stops: gradientStops(resolved, name),
        contrast: checked.filter((r) => gradientOf(r.bg) === name).map(({ fg, ratio, minRatio }) => ({ fg, ratio, minRatio })),
      }];
    })),
  };
}

// ── Working them out ──────────────────────────────────────────────

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;
const floor4 = (n: number) => Math.floor(n * 10_000) / 10_000;

/** Which way round the second hue lies: away from the olive and mustard that a
 * dark yellow gives, so towards magenta from either side. */
export const hueTurn = (h: number): 1 | -1 => {
  const hue = ((h % 360) + 360) % 360;
  return hue >= 110 && hue < 330 ? 1 : -1;
};

/** The most chroma sRGB holds there, up to `c`. */
const held = (l: number, c: number, h: number): number =>
  Math.min(c, floor4(clampChroma({ mode: "oklch", l, c, h }, "oklch", "rgb").c ?? 0));

/** Degrees between the two hues. 60 reads as two neighbours. 80 reached a
 * third colour name on a loud surface, and on a quiet one is hardly seen. */
const PROMO_TURN = 60;
/** Under this it reads as one colour, badly lit. */
const PROMO_LEAST = 25;
const FEATURE_TURN = 80;
/** Nothing outside sRGB is moved further than this, and no turn is sharper. */
const LOSS_LIMIT = 1;
const BEND_LIMIT = 1;
const clean = (from: Lch, to: Lch, mix: Gradient["mix"]) =>
  lost(from, to, mix) <= LOSS_LIMIT && sharpest(from, to, mix) <= BEND_LIMIT;
/** The step from the page to a quiet tint, and its chroma. */
const TINT = {
  hero: { light: { l: -0.03, c: 0.045 }, dark: { l: 0.08, c: 0.06 } },
  feature: { light: { l: -0.02, c: 0.035 }, dark: { l: 0.08, c: 0.045 } },
} as const;

const scoped = (def: TokenDef): TokenDef => token({ ...def, scopes: [...GRADIENT_SCOPES] });

/** A theme with its gradients worked out from its own colours. A token in `own`
 * is the theme's choice: it is kept, and left for the gate. */
export function withGradients(theme: ThemeDef, own: ThemeDef, palette: Palette, slots: SlotMap, scheme: Scheme): ThemeDef {
  const base: ThemeDef = Object.fromEntries(Object.entries(theme).filter(([name]) => !GRADIENT_TOKENS.includes(name)));
  const resolved = resolve(base, palette, slots);
  const raw = unclamped(base, palette, slots);
  // A colour outside sRGB is held to it here, or the browser would mix from the
  // colour as it is written, and not from the one that is measured.
  const same = (name: string): TokenDef =>
    scoped({ from: ref[name]!, ...(raw(name).c > resolved[name]!.oklch.c + 0.001 && { c: cap(floor4(resolved[name]!.oklch.c)) }) });
  const solved: ThemeDef = {
    ...solveTint(resolved, "hero", scheme, same),
    ...solvePromo(resolved, same),
    ...solveTint(resolved, "feature", scheme, same),
  };
  return { ...base, ...solved, ...Object.fromEntries(GRADIENT_TOKENS.filter((name) => name in own).map((name) => [name, theme[name]!])) };
}

const reads = (resolved: ResolvedTheme, name: GradientName, from: Lch, to: Lch): boolean => {
  const { marks, mix, ground } = GRADIENTS[name];
  const colours = samplesOf(from, to, mix);
  return marks.every(({ fg, minRatio }) =>
    // What misses on the flat colour is not this gradient's to mend.
    lowest(resolved, fg, [resolved[ground]!.hex]) < minRatio || lowest(resolved, fg, colours) >= minRatio);
};

/** The accent, and its neighbour at the same lightness and as much of its
 * chroma as fits. Where the way there is not clean the neighbour is a nearer
 * one, not a greyer one. Where the label does not read, it moves away from the
 * label by hundredths until it does on every point. */
function solvePromo(resolved: ResolvedTheme, same: (name: string) => TokenDef): ThemeDef {
  const accent = resolved.fillAccent!.oklch;
  const label = resolved.fgOnAccent!.oklch;
  const from: Lch = { l: accent.l, c: accent.c, h: accent.h };
  const turn = hueTurn(accent.h);
  const step = label.l > accent.l ? -0.01 : 0.01;
  const start = same("fillAccent");
  for (let i = 0; i <= 15; i++) {
    const l = round4(accent.l + i * step);
    if (l <= 0 || l >= 1) break;
    for (let angle = PROMO_TURN; angle >= PROMO_LEAST; angle -= 5) {
      const h = accent.h + turn * angle;
      const most = held(l, accent.c, h);
      for (const share of [1, 0.9]) {
        const to: Lch = { l, c: floor4(most * share), h };
        if (!clean(from, to, "oklch") || !reads(resolved, "promo", from, to)) continue;
        return {
          gradientPromoFrom: start,
          gradientPromoTo: scoped({
            from: ref.fillAccent!,
            ...(i > 0 && { l: delta(round4(i * step)) }),
            c: cap(to.c),
            h: delta(turn * angle),
          }),
        };
      }
    }
  }
  // No neighbour is clean and readable: the accent itself is both.
  return { gradientPromoFrom: start, gradientPromoTo: start };
}

/** A tint a step from the page: strong as designed, or as much of that as lets
 * the page's own text read. */
function solveTint(resolved: ResolvedTheme, name: "hero" | "feature", scheme: Scheme, same: (name: string) => TokenDef): ThemeDef {
  const accent = resolved.fillAccent!.oklch;
  const page = resolved.bgPrimary!.oklch;
  const { from: fromName, to: toName } = GRADIENTS[name];
  const step = TINT[name][scheme];
  const h2 = accent.h + hueTurn(accent.h) * FEATURE_TURN;
  for (let share = 20; share > 0; share--) {
    const l = round4(page.l + (step.l * share) / 20);
    const c = floor4((step.c * share) / 20);
    // One chroma for both hues, or the weaker would look like a stain.
    const even = name === "hero" ? held(l, c, accent.h) : Math.min(held(l, c, accent.h), held(l, c, h2));
    const chroma = Math.min(even, accent.c);
    const from: Lch = { l, c: chroma, h: accent.h };
    const to: Lch = name === "hero" ? page : { l, c: chroma, h: h2 };
    if (!clean(from, to, GRADIENTS[name].mix) || !reads(resolved, name, from, to)) continue;
    const tint = { from: ref.fillAccent!, l: set(l), c: cap(even) };
    return {
      [fromName]: scoped(tint),
      [toName]: name === "hero" ? same("bgPrimary") : scoped({ ...tint, h: delta(hueTurn(accent.h) * FEATURE_TURN) }),
    };
  }
  // No step leaves the text readable: the page itself does.
  const flat = same("bgPrimary");
  return { [fromName]: flat, [toName]: flat };
}

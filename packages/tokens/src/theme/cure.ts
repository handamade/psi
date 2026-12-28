// D219 — which override makes a colour read, with a value that passes. Every
// answer is built through the theme's own gates before it is given.
import { clampChroma } from "culori";
import { componentColours } from "../component-text.js";
import { componentVars } from "../components/registry.js";
import { compositeHex, type ContrastResult } from "../contrast-matrix.js";
import { DIRECTION_TOKENS, other } from "../direction.js";
import type { ThemeDef, TokenDef } from "../dsl/types.js";
import { gradientOf } from "../gradients.js";
import { solveInk } from "../generate/on-tint.js";
import { contrastOf, hexFor, parseColor } from "../generate/solve.js";
import type { CustomerTheme } from "../themes/customers/index.js";
import type { ThemeFindings } from "./gate.js";
import type { ThemeCure, ThemeWarning } from "./warnings.js";

export interface Built {
  def: ThemeDef;
  found: ThemeFindings;
}

/** A pair that misses, whether it warns or refuses the theme. */
type Miss = Pick<ContrastResult, "fg" | "bg" | "over" | "ratio" | "minRatio"> & { preset?: string };

/** The entry of a theme that a cure sets: a semantic token, or a component's. */
interface Target {
  name: string;
  semantic: boolean;
}

/** A neutral tint that the theme leaves to Psi is thinned until its label reads
 * (on-tint.ts), so where it is too thin to see, the label is what to move. */
const TINT_LABEL: Readonly<Record<string, string>> = { fillTintNeutral: "fgSecondary", fillTintNeutralStrong: "fgPrimary" };

/** How many values of one colour are built before giving up. */
const ATTEMPTS = 8;

/** How much a pair that already misses may lose to a cure of another colour:
 * a darker accent makes its tint a little darker too. */
const SLACK = 0.1;

const missesOf = ({ contrastFailures, details }: ThemeFindings): Miss[] =>
  [...contrastFailures, ...details.filter((d) => d.code === "contrast" || d.code === "tint-separation")];

const keyOf = (m: Miss) => [m.fg, m.bg, ...(m.over ?? []), m.preset ?? ""].join("|");

/** What else a theme's check says, without the numbers, which move. */
const othersOf = ({ details, scopeViolations, chartFailures }: ThemeFindings): string[] => [
  ...details.flatMap((d: ThemeWarning) =>
    d.code === "gamut" || d.code === "unchecked" ? [`${d.code}|${d.token}`]
      : d.code === "chart-distance" ? [d.code]
        : d.code === "market-distance" ? [[d.code, d.a, d.b, d.preset].join("|")] : []),
  ...scopeViolations.map((v) => `scope|${v.component}|${v.key}`),
  ...chartFailures,
];

export function mergeCure(theme: CustomerTheme, cure: ThemeCure): CustomerTheme {
  return {
    ...theme,
    overrides: { ...theme.overrides, ...cure.overrides },
    componentOverrides: { ...theme.componentOverrides, ...cure.componentOverrides },
  };
}

/** Finds the cure of any miss in `built`. A colour is searched once, however
 * many of its pairs miss. */
export function cureFinder(theme: CustomerTheme, built: Built, build: (theme: CustomerTheme) => Built): (miss: Miss) => ThemeCure | undefined {
  const misses = missesOf(built.found);
  const before = new Map(misses.map((m) => [keyOf(m), m.ratio]));
  const others = new Set(othersOf(built.found));
  const { resolved } = built.found;
  const { sourceOf, colourOf } = componentColours(resolved, componentVars, theme.componentOverrides);

  /** The entry of the theme that holds a miss's text: its semantic colour, or
   * the component's own when the theme has set a colour on either side, since
   * another colour for every use would not be what it asked for. */
  const targetOf = ({ fg, bg, preset }: Miss): Target | undefined => {
    // D234: the text reads on the flat colour; the gradient is what to change.
    if (gradientOf(bg)) return undefined;
    if (!fg.startsWith("--psi-")) {
      // `blue-up` draws up and down in Psi's own colours, whatever the theme sets.
      if (preset === "blue-up" && (DIRECTION_TOKENS as readonly string[]).includes(fg)) return undefined;
      const name = preset === "red-up" ? other(fg) : fg;
      const label = TINT_LABEL[name];
      return { name: label && !(name in (theme.overrides ?? {})) && label in (theme.overrides ?? {}) ? label : name, semantic: true };
    }
    const text = sourceOf(fg.slice("--psi-".length));
    // The page's own colours on an AppShell's frame, under their CSS names.
    if (text.semantic && cssName(text.token) === fg) return { name: text.token, semantic: true };
    if (text.own) return { name: text.own, semantic: false };
    if (text.semantic && !sourceOf(bg.slice("--psi-".length)).own) return { name: text.token, semantic: true };
    return { name: text.semantic ? fg.slice("--psi-".length) : text.token, semantic: false };
  };

  const passes = (cure: ThemeCure, mine: ReadonlySet<string>): boolean => {
    const { found } = build(mergeCure(theme, cure));
    return missesOf(found).every((m) => {
      const was = before.get(keyOf(m));
      return !mine.has(keyOf(m)) && was !== undefined && m.ratio >= was - SLACK;
    }) && othersOf(found).every((o) => others.has(o));
  };

  /** Lightness by hundredths, first away from what the colour sits on. */
  const directions = (hex: string): ("light" | "dark")[] =>
    contrastOf(hex, "#ffffff") < contrastOf(hex, "#000000") ? ["light", "dark"] : ["dark", "light"];

  const search = (target: Target, mine: Miss[]): ThemeCure | undefined => {
    const keys = new Set(mine.map(keyOf));
    let left = ATTEMPTS;
    const holds = (cure: ThemeCure): boolean => left > 0 && (left--, passes(cure, keys));
    const grounds = mine.map(groundOf);
    /** Cheap, before a build: a tint made of the text moves with it, so this
     * lets a hair through that the build then refuses. */
    const clear = (hex: string, alpha: number) => mine.every((m, i) => {
      const ground = grounds[i]!;
      return contrastOf(alpha < 1 ? compositeHex(hex, alpha, ground) : hex, ground) >= m.minRatio * 0.95;
    });

    if (target.semantic) {
      const { name } = target;
      const def = built.def[name];
      // A static colour is the same in every theme, and a chart's is solved.
      if (!def || /Static|^dataSeries/.test(name)) return undefined;
      const from: TokenDef = { ...def };
      delete (from as { scopes?: unknown }).scopes;
      const own = resolved[name]!;
      const alpha = own.oklch.alpha ?? 1;
      for (let a = Math.floor(alpha * 100) + 1; a <= 100; a++) {
        const cure = { overrides: { [name]: { ...from, alpha: a / 100 } } };
        if (clear(own.hex, a / 100) && holds(cure)) return cure;
      }
      left = ATTEMPTS;
      for (const scheme of directions(grounds[0]!)) {
        const found = solveInk(from, startOf(own.oklch.l, scheme), scheme, {
          chroma: ({ l }) => fit(l!.op === "set" ? l!.value : own.oklch.l, own.oklch.c, own.oklch.h).c,
          passes: (next) => {
            const l = next.l!.op === "set" ? next.l!.value : 0;
            return clear(fit(l, own.oklch.c, own.oklch.h).hex, alpha) && holds({ overrides: { [name]: next } });
          },
        });
        if (found) return { overrides: { [name]: found } };
        left = ATTEMPTS;
      }
      return undefined;
    }

    const colour = colourOf(target.name);
    const parsed = parseColor(theme.componentOverrides?.[target.name] ?? "") ?? (colour && parseColor(colour.hex));
    if (!parsed || !colour) return undefined;
    const hue = Math.round((parsed.h ?? 0) * 100) / 100;
    for (let a = Math.floor(colour.alpha * 100) + 1; a <= 100; a++) {
      const value = `oklch(${round4(parsed.l)} ${round4(parsed.c)} ${hue}${a < 100 ? ` / ${a / 100}` : ""})`;
      const cure = { componentOverrides: { [target.name]: value } };
      if (clear(colour.hex, a / 100) && holds(cure)) return cure;
    }
    left = ATTEMPTS;
    for (const scheme of directions(grounds[0]!)) {
      const step = scheme === "dark" ? 1 : -1;
      for (let l = startOf(parsed.l, scheme); l >= 0 && l <= 100; l += step) {
        const { hex, c, h } = fit(l / 100, parsed.c, parsed.h ?? 0);
        const cure = { componentOverrides: { [target.name]: `oklch(${l / 100} ${c} ${h})` } };
        if (clear(hex, 1) && holds(cure)) return cure;
      }
      left = ATTEMPTS;
    }
    return undefined;
  };

  /** What a miss's text is drawn on, over the page. */
  const groundOf = ({ bg, over = ["bgPrimary"], preset }: Miss): string => {
    const colours = built.found.direction.find((d) => d.preset === preset)?.resolved ?? resolved;
    const draw = (below: string, name: string): string => {
      const own = name.startsWith("--psi-") ? colourOf(name.slice("--psi-".length)) : { hex: colours[name]!.hex, alpha: colours[name]!.oklch.alpha ?? 1 };
      return !own ? below : own.alpha < 1 ? compositeHex(own.hex, own.alpha, below) : own.hex;
    };
    return [bg, ...over].reduceRight(draw, colours.bgPrimary!.hex);
  };

  const cures = new Map<string, ThemeCure | undefined>();
  return (miss) => {
    // The page itself is what no chart colour reads on: moving text is no help.
    if (built.found.chartFailures.length > 0) return undefined;
    const target = targetOf(miss);
    if (!target) return undefined;
    const sameAs = (m: Miss) => {
      const t = targetOf(m);
      return t?.name === target.name && t.semantic === target.semantic;
    };
    const key = `${target.name}|${target.semantic}`;
    if (!cures.has(key)) cures.set(key, search(target, misses.filter(sameAs)));
    return cures.get(key);
  };
}

/** Cures for the colours that refuse a theme, found one after another, each on
 * the theme with those before it: set together they pass, and one that others
 * are made from is listed alone. `partial` when some colour has none. */
export function curesTogether(theme: CustomerTheme, built: Built, build: (theme: CustomerTheme) => Built): { cures: ThemeCure[]; partial: boolean } {
  const cures: ThemeCure[] = [];
  let at = { theme, built };
  for (;;) {
    const cureOf = cureFinder(at.theme, at.built, build);
    const misses = at.built.found.contrastFailures;
    // The colours that tints are made of go first: every other text sits on them.
    const cure = [...misses.filter((m) => TINT_INK.has(m.fg)), ...misses.filter((m) => !TINT_INK.has(m.fg))]
      .reduce<ThemeCure | undefined>((found, miss) => found ?? cureOf(miss), undefined);
    if (!cure) return { cures, partial: at.built.found.contrastFailures.length > 0 };
    cures.push(cure);
    const next = mergeCure(at.theme, cure);
    at = { theme: next, built: build(next) };
  }
}

const TINT_INK: ReadonlySet<string> = new Set(["fgAccent", "fgSuccess", "fgWarning", "fgDanger"]);

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** The custom property of a semantic colour. */
const cssName = (name: string) => `--psi-${name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}`;

/** The first whole hundredth of lightness past a colour's own. */
const startOf = (l: number, scheme: "light" | "dark") =>
  scheme === "dark" ? Math.floor(l * 100 + 1e-6) + 1 : Math.ceil(l * 100 - 1e-6) - 1;

/** The colour at a lightness, with the chroma sRGB holds there. */
function fit(l: number, chroma: number, h: number): { hex: string; c: number; h: number } {
  const held = clampChroma({ mode: "oklch", l, c: chroma, h }, "oklch", "rgb");
  const c = Math.floor((held.c ?? 0) * 10_000) / 10_000;
  return { hex: hexFor(l, c, h), c, h: Math.round(h * 100) / 100 };
}

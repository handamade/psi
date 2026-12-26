/** D194 — the colours of a market: up, down, buy and sell.
 *
 * Each meaning has three tokens: `data*`, the mark (and text on the page or a
 * Panel); `fg*`, the ink that reads anywhere, on every table row and tint; and
 * `fillTint*`, a wash of the mark. Up and down also have named presets, which
 * an app picks with `data-psi-direction`. Buy and sell have one pair.
 * See docs/superpowers/specs/2026-12-23-d194-market-colours-live-cells-design.md. */
import { belowLimit, checkContrast, describeBackground, type ContrastPair, type ContrastResult } from "./contrast-matrix.js";
import { SIDE_BUTTON_STATES } from "./components/button.js";
import { cap, ref, set, slot, token } from "./dsl/builders.js";
import { resolve, type ResolvedTheme } from "./dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef, TokenDef } from "./dsl/types.js";
import { closestPair, type View } from "./generate/chart-series.js";
import { solveInk } from "./generate/on-tint.js";
import type { ThemeWarning } from "./theme/warnings.js";

type Scheme = "light" | "dark";

/** The presets, named by the colour that means up. The first is the default. */
export const DIRECTION_PRESETS = ["green-up", "red-up", "blue-up"] as const;
export type DirectionPreset = (typeof DIRECTION_PRESETS)[number];

/** The tokens a preset sets. */
export const DIRECTION_TOKENS = ["dataUp", "dataDown", "fgUp", "fgDown", "fillTintUp", "fillTintDown"] as const;
/** Buy and sell, which no preset changes. */
export const SIDE_TOKENS = ["dataBuy", "dataSell", "fgBuy", "fgSell", "fillTintBuy", "fillTintSell"] as const;

/** Up and down are held apart as chart series are (D162). */
export const DIRECTION_DELTA_E_FLOOR = 7;

const MARK_SCOPES = ["text", "surface", "border", "fill", "stroke"] as const;
/** Lightness of a mark and of an ink. Whole hundredths; a custom theme's are
 * stepped from here. The marks are `fgSuccess` and `fgDanger`'s, so charts
 * draw what they drew. An ink is a step past its mark: at 0.75 in dark, `down`
 * on a `buy` tint in a selected row read 4.36. The green ink has its own step,
 * because at 0.78 for both, green and red were ΔE 5.4 apart in dark under
 * deuteranopia; at 0.76 and 0.78 they are 8.2. */
const MARK_L = { light: 48, dark: 75 } as const;
const INK_L = { light: { green: 44, other: 45 }, dark: { green: 76, other: 78 } } as const;
const TINT_ALPHA = { light: 0.12, dark: 0.15 } as const;

const HUE = { blue: 260, red: 25, orange: 50, green: 155 } as const;
/** The chroma sRGB holds at each hue and lightness, so no build warns of
 * clamping (D39). */
const CHROMA = {
  light: { mark: { blue: 0.1957, red: 0.1945, orange: 0.1268, green: 0.1186 }, ink: { blue: 0.1835, red: 0.1824, orange: 0.1189 } },
  dark: { mark: { blue: 0.1286, red: 0.1505, orange: 0.166, green: 0.1853 }, ink: { blue: 0.1118, red: 0.1283, orange: 0.142 } },
} as const;

const fixedMark = (scheme: Scheme, hue: keyof typeof HUE): TokenDef =>
  token({
    from: ref.bgPrimary,
    l: set(MARK_L[scheme] / 100),
    c: set(CHROMA[scheme].mark[hue]),
    h: set(HUE[hue]),
    scopes: [...MARK_SCOPES],
  });
const inkOf = (scheme: Scheme, mark: string, chroma: number, hue: "green" | "other" = "other"): TokenDef =>
  token({ from: ref[mark], l: set(INK_L[scheme][hue] / 100), c: cap(chroma), scopes: ["text"] });
const tintOf = (scheme: Scheme, mark: string): TokenDef =>
  token({ from: ref[mark], alpha: TINT_ALPHA[scheme], scopes: ["surface"] });

/** The twelve tokens of a base theme. Up and down start from the theme's green
 * and red, as `fgSuccess` and `fgDanger` do, and are their own tokens, so an
 * app that recolours its errors does not recolour the market. */
export function directionTokens(scheme: Scheme): ThemeDef {
  const l = set(MARK_L[scheme] / 100);
  const dark = scheme === "dark";
  return {
    dataUp: token({ from: slot.success, l, c: cap(dark ? 0.23 : 0.1187), scopes: [...MARK_SCOPES] }),
    dataDown: token({ from: slot.danger, l, c: cap(dark ? 0.1505 : 0.1946), scopes: [...MARK_SCOPES] }),
    dataBuy: fixedMark(scheme, "blue"),
    dataSell: fixedMark(scheme, "red"),
    // Dark: the chroma its mark holds, not the 0.1878 this lightness could,
    // which a browser would take from the mark's formula and the build not.
    fgUp: inkOf(scheme, "dataUp", dark ? 0.1853 : 0.1087, "green"),
    fgDown: inkOf(scheme, "dataDown", CHROMA[scheme].ink.red),
    fgBuy: inkOf(scheme, "dataBuy", CHROMA[scheme].ink.blue),
    fgSell: inkOf(scheme, "dataSell", CHROMA[scheme].ink.red),
    fillTintUp: tintOf(scheme, "dataUp"),
    fillTintDown: tintOf(scheme, "dataDown"),
    fillTintBuy: tintOf(scheme, "dataBuy"),
    fillTintSell: tintOf(scheme, "dataSell"),
  };
}

// ── The gate ──────────────────────────────────────────────────────

const MARKS = ["dataUp", "dataDown", "dataBuy", "dataSell"] as const;
const INKS = ["fgUp", "fgDown", "fgBuy", "fgSell"] as const;
const TINTS = ["fillTintUp", "fillTintDown", "fillTintBuy", "fillTintSell"] as const;
/** The page, and a table's row at rest, hovered and selected (D173). */
const ROWS: ReadonlyArray<readonly string[]> = [
  ["bgPrimary"],
  ["bgSecondary"],
  ["fillNeutral3"],
  ["fillTintAccent", "bgSecondary"],
];
/** What a cell's bar can lie on besides a row: a flash, which takes the place
 * of the row's own colour, so it is over the table's background alone. */
const FLASHES: ReadonlyArray<readonly string[]> = [
  ["fillTintUp", "bgSecondary"],
  ["fillTintDown", "bgSecondary"],
];
const AA = 4.5;

/** Every text and background a market colour can meet. */
export const directionPairs: readonly ContrastPair[] = [
  ...MARKS.flatMap((fg) => ["bgPrimary", "bgSecondary"].map((bg) => ({ fg, bg, minRatio: AA }))),
  ...INKS.flatMap((fg) => ROWS.map(([bg, ...over]) => ({ fg, bg: bg!, ...(over.length > 0 && { over }), minRatio: AA }))),
  // Any ink on any tint, not only its own: a rising P&L sits in a cell that
  // flashes down, and a buy price on a falling bar.
  ...[...INKS, "fgPrimary"].flatMap((fg) =>
    TINTS.flatMap((bg) => [...ROWS, ...FLASHES].map((over) => ({ fg, bg, over, minRatio: AA }))),
  ),
  // A bar without a tone. Body text on it is in wcagAAPairs.
  ...INKS.map((fg) => ({ fg, bg: "fillNeutral6", minRatio: AA })),
];

/** What a `buy` or `sell` Button draws under the pointer and pressed (D223): its
 * label, and the triangle of a Price in it, a mark that needs 3:1. At rest it is
 * an ink on its own tint, held above. Not in directionPairs, which the solver
 * fits colours to: every theme Psi derives passes these as it is. */
export const sideButtonPairs: readonly ContrastPair[] = (["Buy", "Sell"] as const).flatMap((side) =>
  Object.values(SIDE_BUTTON_STATES).flatMap(({ tint, ink }) =>
    ROWS.flatMap((over) => {
      const on = { bg: `fillTint${side}`, over, strength: tint };
      return [
        { ...on, fg: `fg${side}`, mixed: { share: ink, with: "fgPrimary" }, minRatio: AA },
        ...["fgUp", "fgDown"].map((fg) => ({ ...on, fg, minRatio: 3 })),
      ];
    }),
  ),
);

const pairsOf = (fg: string) => directionPairs.filter((p) => p.fg === fg);

/** Two colours that must not be mistaken for each other, at their closest. */
export interface DirectionDistance {
  a: string;
  b: string;
  view: View;
  deltaE: number;
}

export interface DirectionReport {
  preset: DirectionPreset;
  resolved: ResolvedTheme;
  failures: ContrastResult[];
  distances: DirectionDistance[];
}

// ── Presets ───────────────────────────────────────────────────────

/** The scheme a theme draws in, read off its own page and text. */
function schemeOf(theme: ThemeDef, palette: Palette, slots: SlotMap): Scheme {
  const { bgPrimary, fgPrimary } = resolve(theme, palette, slots);
  return fgPrimary!.oklch.l > bgPrimary!.oklch.l ? "dark" : "light";
}

/** `dataUp` for `dataDown` and back; any other name as it is. What `red-up` is
 * to `green-up`. */
export const other = (name: string): string => {
  if (!(DIRECTION_TOKENS as readonly string[]).includes(name)) return name;
  return name.endsWith("Up") ? name.replace(/Up$/, "Down") : name.replace(/Down$/, "Up");
};

/** The presets a theme declares: `red-up` is `green-up` exchanged. */
export const DECLARED_PRESETS = ["green-up", "blue-up"] as const;

/** The private custom property that holds one of the six tokens under one
 * preset. A theme declares these, never the public six: base.css picks. */
export function directionSourceVar(preset: DirectionPreset, name: string): string {
  const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  return preset === "red-up" ? `--_psi-green-up-${kebab(other(name))}` : `--_psi-${preset}-${kebab(name)}`;
}

/** The six direction tokens of one preset for a theme that carries the
 * default ones. */
export function directionPreset(
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  preset: DirectionPreset,
): ThemeDef {
  const own = Object.fromEntries(DIRECTION_TOKENS.map((name) => [name, theme[name]!]));
  if (preset === "green-up") return own;
  if (preset === "red-up") {
    return Object.fromEntries(DIRECTION_TOKENS.map((name) => {
      const def = theme[other(name)]!;
      const from = def.from.type === "ref" ? ref[other(def.from.name)]! : def.from;
      return [name, { ...def, from }];
    }));
  }
  const scheme = schemeOf(theme, palette, slots);
  const blue: ThemeDef = {
    ...theme,
    dataUp: fixedMark(scheme, "blue"),
    dataDown: fixedMark(scheme, "orange"),
    fgUp: inkOf(scheme, "dataUp", CHROMA[scheme].ink.blue),
    fgDown: inkOf(scheme, "dataDown", CHROMA[scheme].ink.orange),
    fillTintUp: tintOf(scheme, "dataUp"),
    fillTintDown: tintOf(scheme, "dataDown"),
  };
  const solved = solveTokens(blue, ["dataUp", "dataDown", "fgUp", "fgDown"], palette, slots, scheme);
  return Object.fromEntries(DIRECTION_TOKENS.map((name) => [name, solved[name]!]));
}

/** The part of a theme the pairs read, so a solve does not resolve the rest of
 * it a hundred times. */
function measured(theme: ThemeDef): ThemeDef {
  const out: ThemeDef = {};
  const add = (name: string): void => {
    const def = theme[name];
    if (!def || name in out) return;
    out[name] = def;
    if (def.from.type === "ref") add(def.from.name);
  };
  for (const { fg, bg, over } of directionPairs) [fg, bg, ...(over ?? [])].forEach(add);
  return out;
}

/** Move each of `names` that misses 4.5 by hundredths, marks before inks,
 * because an ink is measured on the marks' tints. One no step can bring there
 * stays as it is, for the check to report. */
function solveTokens(
  theme: ThemeDef,
  names: readonly string[],
  palette: Palette,
  slots: SlotMap,
  scheme: Scheme,
  /** Presets the theme is measured under as well. */
  also: readonly ThemeDef[] = [],
): ThemeDef {
  const out: ThemeDef = { ...theme };
  const views: ThemeDef[] = [{}, ...also];
  const resolveUnder = (view: ThemeDef) => resolve(measured({ ...out, ...view }), palette, slots);
  for (const group of [MARKS, INKS]) {
    const here = group.filter((name) => names.includes(name));
    const resolved = views.map(resolveUnder);
    for (const name of here) {
      const pairs = pairsOf(name);
      if (resolved.every((r) => checkContrast(r, [...pairs]).every((p) => p.pass))) {
        out[name] = held(out[name]!, resolved[0]![name]!.oklch.c, out, resolved[0]!);
        continue;
      }
      const at = measured(out);
      out[name] = solveInk(out[name]!, startOf(out[name]!, scheme), scheme, {
        chroma: (def) => resolve({ ...at, [name]: def }, palette, slots)[name]!.oklch.c,
        passes: (def) => views.every((view) =>
          checkContrast(resolve({ ...at, [name]: def, ...view }, palette, slots), [...pairs]).every((p) => p.pass)),
      }) ?? out[name]!;
    }
  }
  return out;
}

/** The step a solve starts from: the token's own lightness, when it sets one. */
const startOf = (def: TokenDef, scheme: Scheme): number =>
  def.l?.op === "set" ? Math.round(def.l.value * 100) : MARK_L[scheme];

/** The token with its chroma lowered to what sRGB holds, when it asked for
 * more: a brand's green can be a narrower hue than Psi's, and the build warns
 * of every colour it clamps. */
function held(def: TokenDef, chroma: number, theme: ThemeDef, resolved: ResolvedTheme): TokenDef {
  if (def.c?.op !== "cap" || def.from.type !== "ref" || !(def.from.name in theme)) return def;
  const asked = Math.min(resolved[def.from.name]!.oklch.c, def.c.value);
  return asked - chroma > 0.001 ? { ...def, c: cap(Math.floor(chroma * 10_000) / 10_000) } : def;
}

/** A custom theme with its market colours fitted to its own surfaces. A theme
 * that sets `fgSuccess` or `fgDanger` and not `dataUp` or `dataDown` keeps
 * those colours for its market, as its charts had them before D194, unless the
 * two are too close to tell apart: then its anchors are drawn at Psi's own
 * lightness, and if those are as well, up and down are Psi's green and red. A token in `own` is the theme's choice and is left for the check. */
export function withDirectionInks(
  theme: ThemeDef,
  own: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  scheme: Scheme,
): ThemeDef {
  const free = [...MARKS, ...INKS].filter((name) => !(name in own));
  const fitted = (start: ThemeDef) => solveTokens(start, free, palette, slots, scheme);
  const kept: ThemeDef = { ...theme };
  for (const [mark, status] of [["dataUp", "fgSuccess"], ["dataDown", "fgDanger"]] as const) {
    if (status in own && !(mark in own)) kept[mark] = { ...theme[status]!, scopes: theme[mark]!.scopes };
  }
  const apart = (def: ThemeDef): number => {
    const r = resolve(measured(def), palette, slots);
    return Math.min(...[["dataUp", "dataDown"], ["fgUp", "fgDown"]].map(([a, b]) => closestPair([r[a!]!.hex, r[b!]!.hex]).deltaE));
  };
  // The status colours, then the anchors at Psi's lightness, then Psi's own
  // green and red: the first whose two stay apart, or the furthest apart.
  let solved = fitted(kept);
  let distance = apart(solved);
  const psi: ThemeDef = { ...theme };
  for (const [mark, hue] of [["dataUp", "green"], ["dataDown", "red"]] as const) if (!(mark in own)) psi[mark] = fixedMark(scheme, hue);
  for (const start of [theme, psi]) {
    if (distance >= DIRECTION_DELTA_E_FLOOR) break;
    const next = fitted(start);
    if (apart(next) > distance) [solved, distance] = [next, apart(next)];
  }
  // Buy and sell sit on the blue preset's tints too.
  const blue = directionPreset(solved, palette, slots, "blue-up");
  return solveTokens(solved, free.filter((name) => name === "fgBuy" || name === "fgSell"), palette, slots, scheme, [blue]);
}

/** Each preset of a theme, with every pair that misses and how far apart its
 * two pairs of colours stay under the simulated deficiencies. */
export function checkDirection(theme: ThemeDef, palette: Palette, slots: SlotMap): DirectionReport[] {
  return DIRECTION_PRESETS.map((preset) => {
    const resolved = resolve({ ...theme, ...directionPreset(theme, palette, slots, preset) }, palette, slots);
    const distances = [["dataUp", "dataDown"], ["fgUp", "fgDown"], ["dataBuy", "dataSell"], ["fgBuy", "fgSell"]].map(
      ([a, b]) => {
        const { view, deltaE } = closestPair([resolved[a!]!.hex, resolved[b!]!.hex]);
        return { a: a!, b: b!, view, deltaE };
      },
    );
    return { preset, resolved, failures: checkContrast(resolved, [...directionPairs, ...sideButtonPairs]).filter((r) => !r.pass), distances };
  });
}

/** An ink in words: a hovered label is a mix, and its own colour measures otherwise. */
const describeText = ({ fg, mixed }: ContrastResult): string =>
  mixed ? `${fg} (${Math.round(mixed.share * 100)}%, the rest ${mixed.with})` : fg;

/** What a report found wrong, one line for each colour with its
 * worst pair, and one more where a mark that needs 3:1 misses as well. */
export function describeDirection(report: DirectionReport): string[] {
  return directionDetails(report).map((d) => d.message);
}

/** The same with its parts (D219). */
export function directionDetails(
  { preset, failures, distances }: DirectionReport,
): Extract<ThemeWarning, { code: "contrast" | "market-distance" }>[] {
  const worst = new Map<string, ContrastResult>();
  for (const f of failures) {
    const key = `${f.fg} ${f.minRatio}`;
    const seen = worst.get(key);
    if (!seen || f.ratio < seen.ratio) worst.set(key, f);
  }
  return [
    ...[...worst.values()].map((f) => ({
      code: "contrast" as const, group: "market" as const, fg: f.fg, bg: f.bg, ...(f.over && { over: f.over }), ratio: f.ratio, minRatio: f.minRatio, preset,
      message: `${describeText(f)} on ${describeBackground(f)} is ${f.ratio} in ${preset} (need ${f.minRatio})`,
    })),
    ...distances
      .filter((d) => d.deltaE < DIRECTION_DELTA_E_FLOOR)
      .map(({ a, b, view, deltaE }) => {
        const shown = belowLimit(deltaE, DIRECTION_DELTA_E_FLOOR, 1);
        return {
          code: "market-distance" as const, a, b, view, deltaE: shown, minDeltaE: DIRECTION_DELTA_E_FLOOR, preset,
          message: `${a} and ${b} are ΔE ${shown.toFixed(1)} apart under ${view} in ${preset} (need ${DIRECTION_DELTA_E_FLOOR})`,
        };
      }),
  ];
}

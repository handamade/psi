import { contrastReport, deriveTheme, serializeThemeScript, type BrandVector, type DerivedPair } from "@handamade/psi-tokens/generate";
import type { buildThemeCss } from "@handamade/psi-tokens/theme";

import { cachesOf, type BrandCaches, type Mode } from "../theme";
import type { Combination } from "./combinations";

const pairs = new Map<string, DerivedPair>();

/** A brand's two themes, solved once: about 44 ms each on a fast machine. */
export function derived(v: BrandVector): DerivedPair {
  const key = JSON.stringify(v);
  const pair = pairs.get(key) ?? deriveTheme(v);
  pairs.set(key, pair);
  return pair;
}

/** What became of one of the three colors in one theme. */
export interface Became {
  where: string;
  hex: string;
}
/** What the page shows of a combination's themes. Plain data, so the build can hand over the first one. */
export interface View {
  colors: BrandCaches;
  parts: Array<{ part: "Paper" | "Ink" | "Accent"; given: string } & Record<Mode, Became>>;
  /** Pairs of text and background that were measured in each theme, and the least contrast among them. */
  pairs: number;
  lowest: Record<Mode, number>;
  /** Both definitions, and the calls that write them to one stylesheet. */
  script: string;
}

export function viewOf(c: Combination, pair: DerivedPair): View {
  const hex = (mode: Mode, token: string) => pair[mode].resolved[token].hex;
  const text = (mode: Mode) => contrastReport(pair[mode]).filter((r) => r.minRatio >= 4.5);
  const least = (mode: Mode) => Math.min(...text(mode).map((r) => r.ratio));
  return {
    colors: cachesOf(pair),
    parts: [
      { part: "Paper", given: c.paper, light: { where: "Page", hex: hex("light", "bgPrimary") }, dark: { where: "Text", hex: hex("dark", "fgPrimary") } },
      { part: "Ink", given: c.ink, light: { where: "Text", hex: hex("light", "fgPrimary") }, dark: { where: "Page", hex: hex("dark", "bgPrimary") } },
      { part: "Accent", given: c.accent, light: { where: "Button", hex: hex("light", "fillAccent") }, dark: { where: "Button", hex: hex("dark", "fillAccent") } },
    ],
    pairs: text("light").length,
    lowest: { light: least("light"), dark: least("dark") },
    script: serializeThemeScript(pair),
  };
}

/** Both themes in one stylesheet, named as the build script names them. */
export const cssOfPair = (pair: DerivedPair, build: typeof buildThemeCss): string =>
  [build(pair.vector.name, pair.light.customerTheme), build(`${pair.vector.name}-dark`, pair.dark.customerTheme)].map((t) => t.css).join("\n");

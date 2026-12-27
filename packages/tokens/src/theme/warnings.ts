// D219 — a theme's warnings as data: each one a stable code and its parts,
// beside the text a person reads.
import type { ThemeDef } from "../dsl/types.js";
import type { View } from "../generate/chart-series.js";

/** The kinds of warning `buildThemeCss` gives. A code never changes its
 * meaning. A release that adds one names it in its notes. */
export const THEME_WARNING_CODES = [
  "gamut",
  "contrast",
  "tint-separation",
  "chart-distance",
  "market-distance",
  "unchecked",
] as const;
export type ThemeWarningCode = (typeof THEME_WARNING_CODES)[number];

/** What to merge into the theme's definition so that a colour reads: one entry
 * of `overrides`, or one of `componentOverrides`. */
export interface ThemeCure {
  overrides?: ThemeDef;
  componentOverrides?: Record<string, string>;
}

interface Warning<Code extends ThemeWarningCode> {
  code: Code;
  /** The same text as in `warnings`. */
  message: string;
}

/** A colour, its background, and how far apart they are. A semantic colour has
 * its own name (`fgAccent`), a component's the custom property's. */
interface Pair {
  fg: string;
  bg: string;
  /** The surfaces under a translucent `bg`, topmost first. */
  over?: readonly string[];
  /** Two decimals, and never at `minRatio`. */
  ratio: number;
  minRatio: number;
  /** A value that builds without this warning, and without a new one. Left out
   * when no lightness does. */
  cure?: ThemeCure;
}

/** Two colours a reader must tell apart, at their closest. */
interface Distance {
  a: string;
  b: string;
  /** Normal vision, or the deficiency they are closest under. */
  view: View;
  /** OKLab distance × 100: one decimal, and never at `minDeltaE`. */
  deltaE: number;
  minDeltaE: number;
}

export type ThemeWarning =
  /** sRGB cannot show the colour, so it was moved. */
  | (Warning<"gamut"> & { token: string; deltaE: number; hex: string })
  /** Text under its limit: on a tint or a frame's main surface, in an alert, or a market colour. */
  | (Warning<"contrast"> & Pair & {
    group: "tints" | "alerts" | "market";
    /** The market's colours, when it is about one of them. */
    preset?: string;
  })
  /** A neutral tag that cannot be told from what it sits on. */
  | (Warning<"tint-separation"> & Pair)
  /** Two chart series that look alike. */
  | (Warning<"chart-distance"> & Distance)
  /** Up and down, or buy and sell, that look alike. */
  | (Warning<"market-distance"> & Distance & { preset: string })
  /** A value the contrast gate cannot compute. */
  | (Warning<"unchecked"> & { token: string });

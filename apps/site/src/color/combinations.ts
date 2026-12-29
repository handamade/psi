import { parseColor, type BrandVector } from "@handamade/psi-tokens/generate";

import { chromaWord } from "./map";
import type { Mode } from "../theme";

/**
 * The combinations of the Color map page (D236), and the only place they are written. Each is original to
 * Psi. To change one, edit it here: the page, its markdown and the tests read this list, and a test
 * fails when a combination cannot become a readable theme.
 */
export interface Combination {
  name: string;
  /** Tints the light page. In the dark it tints the text. */
  paper: string;
  /** Tints the text of the light page. In the dark it is the page. */
  ink: string;
  /** Buttons, links, and what is chosen. */
  accent: string;
}

export const COMBINATIONS: readonly Combination[] = [
  { name: "Brick yard", paper: "#f5e1c8", ink: "#4a2c22", accent: "#b5432c" },
  { name: "Night ferry", paper: "#dbe6f3", ink: "#1c2b52", accent: "#e88a2a" },
  { name: "Greenhouse", paper: "#e2eccb", ink: "#1f3d33", accent: "#c04a7a" },
  { name: "Swimming lesson", paper: "#cfeeea", ink: "#123a56", accent: "#d9502f" },
  { name: "Lemon kiosk", paper: "#f8eeb0", ink: "#27325e", accent: "#2458c5" },
  { name: "Plum jam", paper: "#f5dbe1", ink: "#472040", accent: "#1f7a68" },
  { name: "Wet slate", paper: "#e3e1ee", ink: "#322f4d", accent: "#5f6f12" },
  { name: "Apricot school", paper: "#fbdcc6", ink: "#3b3514", accent: "#6a48b8" },
];

export const slugOf = (name: string) => name.toLowerCase().replace(/ /g, "-");

/** The three as the generator takes them. It keeps the accent wherever that can be a button, and takes
 * the hue and a little chroma from the other two. */
export function brandOfCombination(c: Combination, mode: Mode, radius: BrandVector["radius"]): BrandVector {
  const [paper, ink, accent] = [c.paper, c.ink, c.accent].map((hex) => {
    const o = parseColor(hex);
    if (o?.h === undefined) throw new Error(`${c.name}: ${hex} has no hue`);
    return { l: Number(o.l.toFixed(5)), c: Number(o.c.toFixed(5)), h: Number(o.h.toFixed(2)) % 360 };
  });
  const tint = ({ c, h }: { c: number; h: number }) => ({ c, h });
  return {
    hue: Math.round(accent.h) % 360,
    chroma: chromaWord(accent.c),
    mode,
    radius,
    name: slugOf(c.name),
    anchors: { accent, paper: tint(paper), ink: tint(ink) },
  };
}

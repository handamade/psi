import { ACCENT_CHROMA, CHROMA_WORDS, contrastOf, hexFor, parseColor, solveL, type BrandVector } from "@handamade/psi-tokens/generate";
import { clampChroma, wcagContrast } from "culori";

import type { Mode } from "../theme";

/** D236: the color map. A row is a hue and a column is a contrast, so everything in one column reads
 * equally well on the page. Lightness is not chosen: it is solved, by the solver Psi's themes use. */

export interface Step {
  /** WCAG 2 contrast against the page: Psi's own light one, or its dark one. */
  ratio: number;
  /** What a color of this step is for, on that page. */
  use: string;
}

export const STEPS: readonly Step[] = [
  { ratio: 1.25, use: "A tint behind text. Nothing that has to be seen" },
  { ratio: 1.8, use: "Lines and decoration" },
  { ratio: 3, use: "Icons, the edges of controls and large text (AA)" },
  { ratio: 4.5, use: "Text (AA)" },
  { ratio: 7, use: "Text, at the stricter level (AAA)" },
  { ratio: 10, use: "Long reading and small text" },
  { ratio: 14, use: "Headings that are almost ink" },
];

/** Thirty degrees apart in OKLCH, from 20 so that Psi's own blue, 260, is one of them. */
export const HUES = [
  { name: "Red", hue: 20 },
  { name: "Orange", hue: 50 },
  { name: "Amber", hue: 80 },
  { name: "Lime", hue: 110 },
  { name: "Green", hue: 140 },
  { name: "Mint", hue: 170 },
  { name: "Teal", hue: 200 },
  { name: "Sky", hue: 230 },
  { name: "Blue", hue: 260 },
  { name: "Violet", hue: 290 },
  { name: "Orchid", hue: 320 },
  { name: "Pink", hue: 350 },
] as const;

/** The chroma every swatch asks for. A screen shows less of it at most steps, and then gets what it can. */
const CHROMA = 0.2;
const WIDE_CHROMA = 0.3;
/** A wide-gamut color is listed when it has at least this much more chroma. Less is not seen. */
const WIDER = 0.01;

export interface Swatch {
  /** The brand's name when the page wears it, and how the map knows it again. */
  id: string;
  name: string;
  hue: number;
  step: number;
  hex: string;
  oklch: string;
  /** What `hex` measures, never rounded up to a limit it misses. */
  ratio: number;
  /** The same step with more color, for a screen that shows Display P3. */
  wide?: string;
}

export interface GroundMap {
  ground: string;
  rows: Swatch[][];
}
/** Both maps, each with the ink of Psi's page it lies on. */
export type ColorMaps = Record<Mode, GroundMap & { ink: string }>;

/** Black or white, for the value printed on a swatch. A step is paler than its page's middle up to 3. */
export const inkOn = (step: number, mode: Mode) => (step <= 3 === (mode === "light") ? "#000000" : "#ffffff");

const round = (n: number, digits: number) => Number(n.toFixed(digits));
export const cssOf = (l: number, c: number, h: number) => `oklch(${round(l, 4)} ${round(c, 4)} ${round(h, 2)})`;
/** Two decimals, cut: 4.499 is not 4.5. */
export const shownRatio = (ratio: number) => Math.floor(ratio * 100 + 1e-6) / 100;

/** The most a Display P3 screen shows of a hue at a step. */
function wideAt(hue: number, step: number, ground: string, mode: Mode): { c: number; css: string } {
  const at = (l: number) => clampChroma({ mode: "oklch", l, c: WIDE_CHROMA, h: hue }, "oklch", "p3");
  // As solveL does, on colors a hex cannot write. Black on a light page and white on a dark one clear every step.
  let [clears, fails] = mode === "light" ? [0, 1] : [1, 0];
  for (let i = 0; i < 24; i++) {
    const l = (clears + fails) / 2;
    if (wcagContrast(at(l), ground) >= step) clears = l;
    else fails = l;
  }
  // Written with four decimals, then moved away from the page until what is written clears the step.
  const written = at(clears);
  const c = Math.floor((written.c ?? 0) * 1e3) / 1e3;
  let l = round(written.l ?? clears, 4);
  while (wcagContrast({ mode: "oklch", l, c, h: hue }, ground) < step) l = round(l + (mode === "light" ? -1e-4 : 1e-4), 4);
  return { c, css: cssOf(l, c, hue) };
}

export function colorMap(ground: string, mode: Mode): GroundMap {
  const direction = mode === "light" ? "darker" : "lighter";
  return {
    ground,
    rows: HUES.map(({ name, hue }) =>
      STEPS.map(({ ratio: step }) => {
        const { l, cleared } = solveL({ c: CHROMA, h: hue, against: ground, target: step, direction });
        if (!cleared) throw new Error(`color map: hue ${hue} cannot reach ${step}:1 on ${ground}`);
        const hex = hexFor(l, CHROMA, hue);
        const drawn = parseColor(hex)!;
        const wide = wideAt(hue, step, ground, mode);
        return {
          id: `${name.toLowerCase()}-${String(step).replace(".", "-")}-on-${mode}`,
          name,
          hue,
          step,
          hex,
          oklch: cssOf(drawn.l, drawn.c, drawn.h ?? hue),
          ratio: shownRatio(contrastOf(hex, ground)),
          ...(wide.c - drawn.c >= WIDER && { wide: wide.css }),
        };
      }),
    ),
  };
}

export const chromaWord = (c: number) =>
  CHROMA_WORDS.reduce((best, w) => (Math.abs(ACCENT_CHROMA[w] - c) < Math.abs(ACCENT_CHROMA[best] - c) ? w : best));

/** The brand a swatch makes. The generator keeps the color itself wherever it can be a button. */
export function brandOf(swatch: Swatch, mode: Mode, radius: BrandVector["radius"]): BrandVector {
  // The drawn color's own hue, which a hex moves a little from the row's: with the row's, the button is another hex.
  const { l, c, h = swatch.hue } = parseColor(swatch.hex)!;
  return {
    hue: swatch.hue,
    chroma: chromaWord(c),
    mode,
    radius,
    name: swatch.id,
    anchors: { accent: { l: round(l, 5), c: round(c, 5), h: round(h, 3) % 360 } },
  };
}

import { resolved } from "../lib/tokens";
import type { Mode } from "../theme";
import { COMBINATIONS, brandOfCombination } from "./combinations";
import { derived, viewOf } from "./derived";
import { HUES, STEPS, colorMap, type ColorMaps } from "./map";

/** The Color map page's data and words, at build time. The page and its markdown twin are both made from this. */

const MODES = ["light", "dark"] as const;
const of = (mode: Mode) => {
  const { bgPrimary, fgPrimary } = resolved(mode).tokens;
  return { ...colorMap(bgPrimary.hex, mode), ink: fgPrimary.hex };
};
export const maps: ColorMaps = { light: of("light"), dark: of("dark") };

/** The combination the page opens with. */
export const firstView = viewOf(COMBINATIONS[0], derived(brandOfCombination(COMBINATIONS[0])));

export const DESCRIPTION = "Colors sorted by how well they read, and combinations of three that become a whole theme.";

export const WORDS = {
  intro: `Pick a color by how well it reads. A row is a hue and a column is a contrast, so every color in one column is as readable as the next. Press one, and this page wears it.`,
  map: `The number over a column is the color's contrast against Psi's page, light or dark, by the WCAG 2 measure. The map changes with the page's color mode.`,
  below: `- **1.25** and **1.8** are for tints and lines: nothing that has to be seen.
- **3** is level AA for icons, the edges of controls and large text.
- **4.5** is level AA for text, and **7** is the stricter level, AAA.
- **10** and **14** are for long reading and for headings.

A button needs a color that can be seen on the page, with a label that can be read on it. Where a swatch cannot do that, the theme keeps its hue and strength and changes only how light it is, and the page says so.

Every value is one that any screen can show (sRGB). Most colors have a stronger version for a screen with a wide gamut, Display P3. It has the same contrast, and is marked **P3** where you copy it.`,
  combinations: `Three colors make a theme: a **paper** for the page, an **ink** for the text and an **accent** for what you press. In the dark, paper and ink change places. Pick a combination and see both themes on Psi's own components.`,
  take: `Download the stylesheet and load it after \`base.css\`, or copy the build script and keep the theme in your repository, where you can go on editing it. Both hold two themes, a light and a dark one. The stylesheet of Night ferry:

\`\`\`tsx
import "@handamade/psi-tokens/base.css";
import "./night-ferry.css";
import "@handamade/psi-tokens/components.css";
import "@handamade/psi-tokens/utilities.css";
import "@handamade/psi-react/styles";
\`\`\`

\`\`\`html
<html data-psi-theme="night-ferry">
<html data-psi-theme="night-ferry-dark">
\`\`\`

The script uses \`@handamade/psi-tokens/theme\`, as the guide [Theming](/docs/get-started/theming/) describes. That guide also shows how to make a theme from colors of your own.`,
} as const;

const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");

export function colorMapMd(): string {
  const mapOf = (mode: Mode) =>
    table(["Hue", ...STEPS.map((s) => `${s.ratio}:1`)], HUES.map(({ name }, i) => [name, ...maps[mode].rows[i].map((s) => `\`${s.hex}\``)]));
  return (
    [
      "# Color map",
      WORDS.intro,
      "## The map",
      WORDS.map,
      ...MODES.flatMap((mode) => [`### On the ${mode} page`, `Against \`${maps[mode].ground}\`.`, mapOf(mode)]),
      "## What a column is for",
      WORDS.below,
      "## Combinations",
      WORDS.combinations,
      table(["Combination", "Paper", "Ink", "Accent"], COMBINATIONS.map((c) => [c.name, ...[c.paper, c.ink, c.accent].map((h) => `\`${h}\``)])),
      "## Take a theme with you",
      WORDS.take,
    ].join("\n\n") + "\n"
  );
}

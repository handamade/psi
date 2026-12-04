import type { Solved } from "../colour/solve.js";
import type { Pick, SurfaceChoice, ThemeName } from "./types.js";

const r3 = (n: number) => Number(n.toFixed(3));
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
const surfaceLabel = (s: SurfaceChoice) => (s === "chart" ? "page + card" : s);

export function snippetHeader(
  theme: ThemeName, surface: SurfaceChoice, worst: { a: number; b: number; view: string; deltaE: number } | null,
): string {
  const w = worst ? `worst ΔE ${worst.deltaE.toFixed(1)} (series ${worst.a} and ${worst.b}, ${worst.view})` : "one colour";
  return `// colour lab — theme ${theme}, surface ${surfaceLabel(surface)}, ${w}`;
}

/** Palette anchors for packages/tokens/src/palettes, resolved for the current theme. */
export function paletteSnippet(picks: Pick[], solved: Solved[], header: string): string {
  return `${header}\n${picks.map((p, i) => {
    const s = solved[i]!;
    return `${key(p.name)}: { l: ${r3(s.l)}, c: ${r3(s.c)}, h: ${r3(s.h)} },\n`;
  }).join("")}`;
}

/** Theme-independent recipes: lightness is solved wherever they're used. */
export function recipeSnippet(picks: Pick[], solved: Solved[], header: string): string {
  return `${header}\n${picks.map((p, i) =>
    `{ name: ${JSON.stringify(p.name)}, h: ${r3(p.h)}, target: ${p.target}, chroma: ${r3(solved[i]!.c)} },\n`,
  ).join("")}`;
}

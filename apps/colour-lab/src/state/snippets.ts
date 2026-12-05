import { contrastOf, hexFor } from "@handamade/psi-tokens/generate";
import type { Solved } from "../colour/solve.js";
import type { Pick, SurfaceChoice, ThemeName } from "./types.js";

const r3 = (n: number) => Number(n.toFixed(3));
const floor3 = (n: number) => Number((Math.floor(n * 1e3 + 1e-9) / 1e3).toFixed(3));
const ceil3 = (n: number) => Number((Math.ceil(n * 1e3 - 1e-9) / 1e3).toFixed(3));
const MAX_NUDGES = 200;

/** Lightness rounded towards more contrast, then nudged 0.001 at a time until every surface is cleared (as D162 does). */
function anchorL(l: number, c: number, h: number, target: number, direction: "darker" | "lighter", surfaces: readonly string[]): number {
  let out = direction === "darker" ? floor3(l) : ceil3(l);
  for (let i = 0; i < MAX_NUDGES; i++) {
    const hex = hexFor(out, c, h);
    if (surfaces.every((s) => contrastOf(hex, s) >= target)) break;
    out = Number((out + (direction === "darker" ? -0.001 : 0.001)).toFixed(3));
    if (out < 0 || out > 1) { out = Math.min(1, Math.max(0, out)); break; }
  }
  return out;
}
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
const surfaceLabel = (s: SurfaceChoice) => (s === "chart" ? "page + card" : s);

export function snippetHeader(
  theme: ThemeName, surface: SurfaceChoice, worst: { a: number; b: number; view: string; deltaE: number } | null,
): string {
  const w = worst ? `worst ΔE ${worst.deltaE.toFixed(1)} (series ${worst.a} and ${worst.b}, ${worst.view})` : "one colour";
  return `// colour lab — theme ${theme}, surface ${surfaceLabel(surface)}, ${w}`;
}

/** Palette anchors for packages/tokens/src/palettes, resolved for the current theme. */
export function paletteSnippet(
  picks: Pick[], solved: Solved[], header: string, direction: "darker" | "lighter", surfaces: readonly string[],
): string {
  return `${header}\n${picks.map((p, i) => {
    const s = solved[i]!;
    const c = floor3(s.c);
    return `${key(p.name)}: { l: ${anchorL(s.l, c, s.h, p.target, direction, surfaces)}, c: ${c}, h: ${r3(s.h)} },\n`;
  }).join("")}`;
}

/** Theme-independent recipes: lightness is solved wherever they're used. */
export function recipeSnippet(picks: Pick[], solved: Solved[], header: string): string {
  return `${header}\n${picks.map((p, i) =>
    `{ name: ${JSON.stringify(p.name)}, h: ${r3(p.h)}, target: ${p.target}, chroma: ${r3(solved[i]!.c)} },\n`,
  ).join("")}`;
}

import { contrastOf, hexFor, parseColor, solveL } from "@handamade/psi-tokens/generate";
import { displayable } from "culori";
import type { Chroma } from "../state/types.js";

export const MAX_FACTOR = 0.85;
export const REDUCED_TOLERANCE = 0.005;

export interface SolveContext {
  surfaces: string[];
  direction: "darker" | "lighter";
  /** Hues whose max chroma bounds "even"; the neutral row is never in it. */
  evenHues: number[];
}

export interface Solved {
  l: number; c: number; h: number; hex: string; contrast: number;
  state: "ok" | "reduced" | "unreachable";
}

/** The largest chroma sRGB shows at this lightness and hue. */
export function maxChroma(l: number, h: number): number {
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (displayable({ mode: "oklch", l, c: mid, h })) lo = mid; else hi = mid;
  }
  return lo;
}

/** The least extreme lightness that clears `target` on every surface, as D162 solves it. */
export function lightnessFor(
  c: number, h: number, surfaces: readonly string[], target: number, direction: "darker" | "lighter",
): { l: number; cleared: boolean } {
  let l: number | null = null;
  for (const against of surfaces) {
    const s = solveL({ c, h, against, target, direction });
    if (!s.cleared) return { l: s.l, cleared: false };
    l = l === null ? s.l : direction === "darker" ? Math.min(l, s.l) : Math.max(l, s.l);
  }
  return { l: l ?? (direction === "darker" ? 0 : 1), cleared: true };
}

export function solveAt(c: number, h: number, target: number, ctx: SolveContext): Solved {
  const { l, cleared } = lightnessFor(c, h, ctx.surfaces, target, ctx.direction);
  const hex = hexFor(l, c, h);
  const shown = parseColor(hex)?.c ?? 0;
  const contrast = Math.min(...ctx.surfaces.map((s) => contrastOf(hex, s)));
  const state = !cleared ? "unreachable" : shown < c - REDUCED_TOLERANCE ? "reduced" : "ok";
  return { l, c, h, hex, contrast, state };
}

/** "max" at one hue: solve, take 85% of the edge there, solve again, take it again. */
function maxAt(h: number, target: number, ctx: SolveContext): number {
  let c = 0.1;
  for (let pass = 0; pass < 2; pass++) {
    const { l } = lightnessFor(c, h, ctx.surfaces, target, ctx.direction);
    c = MAX_FACTOR * maxChroma(l, h);
  }
  return c;
}

export function resolveChroma(chroma: Chroma, h: number, target: number, ctx: SolveContext): number {
  if (typeof chroma === "number") return chroma;
  if (chroma === "max") return maxAt(h, target, ctx);
  const pool = ctx.evenHues.length > 0 ? ctx.evenHues : [h];
  return Math.min(...pool.map((hue) => maxAt(hue, target, ctx)));
}

export function solvePick(p: { h: number; target: number; chroma: Chroma }, ctx: SolveContext): Solved {
  return solveAt(resolveChroma(p.chroma, p.h, p.target, ctx), p.h, p.target, ctx);
}

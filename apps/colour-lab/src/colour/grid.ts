import { direction, slotRows, surfaceHexes } from "../data/themes.js";
import type { Chroma, Pick, Row, SurfaceChoice, ThemeName } from "../state/types.js";
import { resolveChroma, solveAt, type SolveContext, type Solved } from "./solve.js";

export interface Cell { rowId: string; step: number; solved: Solved }

/** How far (degrees) a pick or token hue may sit from a row and still belong to it. */
export const HUE_WINDOW = 10;
export const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** The row a hue belongs to: the closest within HUE_WINDOW, or undefined. */
export function rowFor(rows: Row[], h: number): Row | undefined {
  const best = rows.map((r) => ({ r, gap: hueGap(r.h, h) })).sort((a, b) => a.gap - b.gap)[0];
  return best && best.gap <= HUE_WINDOW ? best.r : undefined;
}

/** Slot rows, added rows, and an implicit row for every pick hue no row is within 10° of (first wins within 10° of each other). */
export function allRows(theme: ThemeName, added: Row[], order: "hue" | "added", picks: Pick[]): Row[] {
  const rows = [...slotRows(theme), ...added];
  for (const p of picks) {
    if (rows.some((r) => hueGap(r.h, p.h) <= HUE_WINDOW)) continue;
    const h = Math.round(p.h);
    rows.push({ id: `implicit-${h}`, name: `hue ${h}`, h: p.h, implicit: true });
  }
  return order === "hue" ? rows.sort((a, b) => a.h - b.h) : rows;
}

export function contextFor(theme: ThemeName, surface: SurfaceChoice, rows: Row[]): SolveContext {
  return {
    surfaces: surfaceHexes(theme, surface),
    direction: direction(theme),
    evenHues: rows.filter((r) => r.fixedC === undefined).map((r) => r.h),
  };
}

export function buildGrid(rows: Row[], steps: number[], chroma: Chroma, ctx: SolveContext): Cell[][] {
  return rows.map((row) =>
    steps.map((step) => {
      const c = row.fixedC ?? resolveChroma(chroma, row.h, step, ctx);
      return { rowId: row.id, step, solved: solveAt(c, row.h, step, ctx) };
    }),
  );
}

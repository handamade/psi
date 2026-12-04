import { direction, slotRows, surfaceHexes } from "../data/themes.js";
import type { Chroma, Row, SurfaceChoice, ThemeName } from "../state/types.js";
import { resolveChroma, solveAt, type SolveContext, type Solved } from "./solve.js";

export interface Cell { rowId: string; step: number; solved: Solved }

export function allRows(theme: ThemeName, added: Row[], order: "hue" | "added"): Row[] {
  const rows = [...slotRows(theme), ...added];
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

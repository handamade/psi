import { describe, expect, it } from "vitest";
import { allRows, buildGrid, contextFor } from "../src/colour/grid.js";
import { tokenPins } from "../src/colour/pins.js";
import { surfaceHexes } from "../src/data/themes.js";
import { defaultState, psiSeriesPicks } from "../src/state/defaults.js";
import { THEME_NAMES } from "../src/state/types.js";

describe("grid", () => {
  const rows = allRows("light", [{ id: "r1", name: "teal", h: 200 }, { id: "r2", name: "violet", h: 300 }], "hue", []);
  const ctx = contextFor("light", "bgPrimary", rows);

  it("puts slot rows and added rows together, sorted by hue", () => {
    expect(rows.map((r) => r.h)).toEqual([...rows.map((r) => r.h)].sort((a, b) => a - b));
    expect(rows.some((r) => r.name === "teal")).toBe(true);
  });

  it("keeps the neutral row out of the even pool", () => {
    expect(ctx.evenHues).not.toContain(rows.find((r) => r.name === "neutral")!.h);
    expect(ctx.evenHues).toContain(200);
  });

  it("solves one cell per row and step, each at its step or above", () => {
    const steps = [1.4, 3, 4.5, 7];
    const grid = buildGrid(rows, steps, "max", ctx);
    expect(grid).toHaveLength(rows.length);
    for (const line of grid) {
      expect(line.map((c) => c.step)).toEqual(steps);
      for (const cell of line) expect(cell.solved.contrast).toBeGreaterThanOrEqual(cell.step - 0.02);
    }
  });

  it("gives every row the same chroma per step in even mode, neutral apart", () => {
    const grid = buildGrid(rows, [3, 4.5], "even", ctx);
    const coloured = grid.filter((_, i) => rows[i]!.fixedC === undefined);
    for (let k = 0; k < 2; k++) {
      const cs = coloured.map((line) => line[k]!.solved.c);
      expect(Math.max(...cs) - Math.min(...cs)).toBeLessThan(1e-9);
    }
  });

  it("pins fgAccent on the accent row at its real contrast, and skips alpha tokens", () => {
    const pins = tokenPins("light", rows, surfaceHexes("light", "bgPrimary"));
    const accent = pins.find((p) => p.token === "fgAccent")!;
    expect(accent.rowId).toBe("slot-accent");
    expect(accent.contrast).toBeCloseTo(5.91, 1);
    expect(pins.some((p) => p.token === "fgSecondary")).toBe(false);
    expect(pins.some((p) => p.token === "bgPrimary")).toBe(false);
    expect(pins.find((p) => p.token === "fgPrimary")!.rowId).toBe("slot-neutral");
  });

  it("pins the D162 series with the default picks and no hand-added rows", () => {
    const picks = psiSeriesPicks("light");
    const own = allRows("light", [], "hue", picks);
    const pins = tokenPins("light", own, surfaceHexes("light", "chart"));
    expect(pins.filter((p) => p.token.startsWith("dataSeries"))).toHaveLength(6);
  });

  for (const theme of THEME_NAMES) {
    it(`gives every default pick a row within 10° on ${theme}`, () => {
      const s = defaultState(theme);
      const own = allRows(theme, s.rows, s.rowOrder, s.picks);
      const gap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
      for (const p of s.picks) expect(own.some((r) => gap(r.h, p.h) <= 10)).toBe(true);
    });
  }

  it("adds one implicit row per cluster of far-off picks, and drops it with the pick", () => {
    const gap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
    const slots = allRows("light", [], "hue", []);
    const h = Array.from({ length: 360 }, (_, i) => i).find((x) => slots.every((r) => gap(r.h, x) > 10 && gap(r.h, x + 5) > 10))!;
    const picks = [{ id: "a", name: "a", h, target: 3, chroma: 0.08 as const }, { id: "b", name: "b", h: h + 5, target: 3, chroma: 0.08 as const }];
    const withPicks = allRows("light", [], "hue", picks);
    const implicit = withPicks.filter((r) => r.implicit);
    expect(implicit).toEqual([{ id: `implicit-${Math.round(h)}`, name: `hue ${Math.round(h)}`, h, implicit: true }]);
    expect(withPicks).toHaveLength(slots.length + 1);
    expect(allRows("light", [], "hue", []).some((r) => r.implicit)).toBe(false);
  });
});

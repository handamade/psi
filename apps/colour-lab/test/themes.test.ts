import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THEMES, direction, slotRows, surfaceHexes } from "../src/data/themes.js";
import { THEME_NAMES } from "../src/state/types.js";

const resolvedDir = fileURLToPath(new URL("../../../packages/tokens/dist/resolved/", import.meta.url));

describe("theme data", () => {
  it("covers exactly the themes the token build resolves", () => {
    const built = readdirSync(resolvedDir).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
    expect([...THEME_NAMES].sort()).toEqual(built.sort());
    expect(Object.keys(THEMES).sort()).toEqual(built.sort());
  });

  it("solves darker on light schemes and lighter on dark ones", () => {
    expect(direction("light")).toBe("darker");
    expect(direction("dark")).toBe("lighter");
  });

  it("measures the chart surface as page and card together", () => {
    expect(surfaceHexes("light", "chart")).toEqual([THEMES.light.tokens.bgPrimary!.hex, THEMES.light.tokens.bgSecondary!.hex]);
    expect(surfaceHexes("light", "fillNeutral1")).toEqual([THEMES.light.tokens.fillNeutral1!.hex]);
  });

  it("builds five slot rows, the neutral one with fgPrimary's chroma", () => {
    const rows = slotRows("light");
    expect(rows.map((r) => r.name)).toEqual(["neutral", "accent", "success", "warning", "danger"]);
    expect(rows.every((r) => r.slot)).toBe(true);
    expect(rows[0]!.fixedC).toBe(THEMES.light.tokens.fgPrimary!.oklch.c);
    expect(rows[1]!.h).toBe(THEMES.light.tokens.fillAccent!.oklch.h);
  });
});

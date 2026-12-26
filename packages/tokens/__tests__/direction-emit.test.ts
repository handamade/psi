import { describe, expect, it } from "vitest";
import { DIRECTION_PRESETS, DIRECTION_TOKENS, checkDirection } from "../src/direction.js";
import { componentVars } from "../src/components/registry.js";
import { directionDependents } from "../src/emit/component-scope.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { emitDirectionCSS, emitThemeCSS, tokenVar } from "../scripts/emit-css.js";
import { emitResolvedJSON } from "../scripts/emit-json.js";
import { token, slot } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";

describe("D194 the emitted presets", () => {
  const theme = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
  const rules = emitDirectionCSS();

  it("a theme declares the sources and never the six public names, so the picking rule is not outranked", () => {
    for (const name of DIRECTION_TOKENS) expect(theme).not.toContain(`    ${tokenVar(name)}:`);
    expect(theme).toContain("--psi-data-buy: ");
    expect(theme.match(/--_psi-(green|blue)-up-/g)!.length).toBeGreaterThanOrEqual(12);
  });

  it("a source derives from its own preset's mark", () => {
    expect(theme).toMatch(/--_psi-green-up-fg-up: oklch\(from var\(--_psi-green-up-data-up\)/);
    expect(theme).toMatch(/--_psi-blue-up-fill-tint-down: oklch\(from var\(--_psi-blue-up-data-down\)/);
  });

  it("every source the rules read is declared by a theme", () => {
    const read = new Set([...rules.matchAll(/--_psi-(?:green|red|blue)-up-[a-z-]+/g)].map((m) => m[0]));
    expect(read.size).toBe(12);
    for (const name of read) expect(theme, name).toContain(`${name}: `);
  });

  it("each preset turns one switch on, and the pick runs wherever a theme or a preset is set", () => {
    for (const preset of DIRECTION_PRESETS) {
      const block = rules.slice(rules.indexOf(`[data-psi-direction="${preset}"]`)).split("}")[0]!;
      expect(block.match(/: initial;/g)).toHaveLength(1);
      expect(block).toContain(`--_psi-direction-${preset}: initial;`);
      expect(block.match(/: ;/g)).toHaveLength(2);
    }
    expect(rules).toContain(":where(:root, [data-psi-theme], [data-psi-direction]) {");
  });

  it("a definition without the tokens gets none", () => {
    const css = emitThemeCSS("bare", { bgPrimary: token({ from: slot.canvas }) }, defaultPalette, defaultSlots, "light");
    expect(css).not.toContain("--_psi-green-up");
  });

  it("component tokens that follow a direction are declared again where it is set", () => {
    expect([...directionDependents(componentVars)].sort()).toEqual([
      "--psi-chart-down", "--psi-chart-up", "--psi-price-down-fg", "--psi-price-up-fg",
      "--psi-table-bar-down-bg", "--psi-table-bar-up-bg", "--psi-table-down-fg",
      "--psi-table-flash-down-bg", "--psi-table-flash-up-bg", "--psi-table-up-fg",
    ]);
    const css = emitComponentVarsCSS("chart", componentVars.chart!);
    const block = css.slice(css.indexOf(":where([data-psi-direction]) {"));
    expect(block).toContain("--psi-chart-up: var(--_psi-set-chart-up, var(--psi-data-up));");
    expect(block).not.toContain("series");
  });

  it("a theme's own component colour is kept under the name a direction element reads, and no outer theme's is", () => {
    const css = emitThemeCSS("x", lightTheme, defaultPalette, defaultSlots, "light", {
      componentOverrides: { "table-up-fg": "#00539c", "table-buy-fg": "#00539c" },
    });
    expect(css).toContain("--_psi-set-table-up-fg: #00539c;");
    expect(css).not.toContain("--_psi-set-table-buy-fg");
    const table = emitComponentVarsCSS("table", componentVars.table!);
    const themed = table.slice(table.indexOf(":where(:root, [data-psi-theme]) {"), table.indexOf(":where([data-psi-direction]) {"));
    expect(themed).toContain("--_psi-set-table-up-fg: initial;");
  });

  it("the resolved JSON lists each preset's six colours", () => {
    const json = JSON.parse(emitResolvedJSON("light", resolve(lightTheme, defaultPalette, defaultSlots), "light",
      checkDirection(lightTheme, defaultPalette, defaultSlots)));
    expect(json.direction.default).toBe("green-up");
    expect(json.direction.presets["green-up"].dataUp.hex).toBe(json.tokens.dataUp.hex);
    expect(json.direction.presets["red-up"].fgUp.hex).toBe(json.tokens.fgDown.hex);
    expect(Object.keys(json.direction.presets["blue-up"])).toEqual([...DIRECTION_TOKENS]);
  });
});

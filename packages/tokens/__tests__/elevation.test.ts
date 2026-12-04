import { describe, expect, it } from "vitest";
import { elevationLevels, lightDirection, shadowCSS } from "../src/scales/elevation.js";
import { shadowVars } from "../src/components/shadow.js";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { emitScaleVarsCSS } from "../scripts/emit-utilities.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { expandScopes } from "../src/scopes.js";

describe("elevation (D161)", () => {
  it("lights the page from up and to the left by default", () => {
    expect(lightDirection).toEqual({ x: 0.5, y: 1 });
  });

  it("gives each level a lit edge, a key and an ambient layer, growing with the level", () => {
    expect(elevationLevels).toEqual({
      raised: [
        { colour: "highlight", length: 1, blur: 0, inset: true },
        { colour: "key", length: 1, blur: 2 },
        { colour: "ambient", length: 2, blur: 8 },
      ],
      overlay: [
        { colour: "highlight", length: 1, blur: 0, inset: true },
        { colour: "key", length: 2, blur: 4 },
        { colour: "ambient", length: 8, blur: 24 },
      ],
      modal: [
        { colour: "highlight", length: 1, blur: 0, inset: true },
        { colour: "key", length: 4, blur: 8 },
        { colour: "ambient", length: 16, blur: 48 },
      ],
    });
  });

  it("writes each layer's offset as the light direction times its length", () => {
    expect(shadowCSS(elevationLevels.raised)).toBe(
      "inset calc(var(--psi-light-x) * 1px) calc(var(--psi-light-y) * 1px) 0px var(--psi-shadow-highlight), " +
        "calc(var(--psi-light-x) * 1px) calc(var(--psi-light-y) * 1px) 2px var(--psi-shadow-key), " +
        "calc(var(--psi-light-x) * 2px) calc(var(--psi-light-y) * 2px) 8px var(--psi-shadow-ambient)",
    );
  });

  it("registers the levels as the shadow family, declared on every themed element", () => {
    expect(Object.keys(shadowVars)).toEqual(["raised", "overlay", "modal"]);
    expect(componentVars.shadow).toBe(shadowVars);
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    for (const level of ["raised", "overlay", "modal"]) expect(scopes.get(`--psi-shadow-${level}`)).toBe("theme");
    const css = emitComponentVarsCSS("shadow", shadowVars, scopes);
    expect(css).toContain(":where(:root, [data-psi-theme]) {");
    expect(css).toContain(`--psi-shadow-modal: ${shadowCSS(elevationLevels.modal)};`);
  });

  it("declares the light on :root with the scales", () => {
    const css = emitScaleVarsCSS();
    expect(css).toContain("--psi-light-x: 0.5;");
    expect(css).toContain("--psi-light-y: 1;");
  });

  it("declares the light once, in the scale vars, and in no component or theme block", () => {
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    const components = Object.entries(componentVars)
      .map(([name, vars]) => emitComponentVarsCSS(name, vars, scopes))
      .join("\n");
    const all = `${emitScaleVarsCSS()}\n${components}`;
    expect(all.match(/--psi-light-x:/g)).toHaveLength(1);
    expect(all.match(/--psi-light-y:/g)).toHaveLength(1);
    expect(components).not.toMatch(/--psi-light-[xy]:/);
  });

  it("scopes the three shadow colours to box-shadow", () => {
    expect(expandScopes(["shadow"])).toEqual(["box-shadow"]);
    for (const name of ["shadowKey", "shadowAmbient", "shadowHighlight"] as const) {
      expect(lightTheme[name].scopes).toEqual(["shadow"]);
      expect(darkTheme[name].scopes).toEqual(["shadow"]);
    }
  });

  it("makes dark shadows stronger than light ones", () => {
    const light = resolve(lightTheme, defaultPalette, defaultSlots);
    const dark = resolve(darkTheme, defaultPalette, defaultSlots);
    expect(light.shadowKey.oklch.alpha).toBe(0.1);
    expect(light.shadowAmbient.oklch.alpha).toBe(0.14);
    expect(dark.shadowKey.oklch.alpha).toBe(0.55);
    expect(dark.shadowAmbient.oklch.alpha).toBe(0.7);
    expect(dark.shadowHighlight.oklch.alpha).toBe(0.14);
    expect(light.shadowKey.oklch.l).toBeCloseTo(0.15, 5);
    expect(dark.shadowKey.oklch.l).toBeCloseTo(0.02, 5);
    expect(light.shadowKey.oklch.c).toBeLessThanOrEqual(0.02);
  });

  it("gives every customer theme the three shadow colours", () => {
    for (const c of Object.values(customerThemes)) {
      const r = resolve(assembleCustomerTheme(c), c.palette, c.slots);
      for (const name of ["shadowKey", "shadowAmbient", "shadowHighlight"]) expect(r[name], name).toBeDefined();
    }
  });
});

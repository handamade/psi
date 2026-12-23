import { describe, expect, it } from "vitest";
import { emitScaleVarsCSS, emitUtilitiesCSS } from "../scripts/emit-utilities.js";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { comboName, typographyCombos } from "../src/scales/typography.js";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { isBrandVector } from "../src/generate/types.js";
import { parsePrompt } from "../src/generate/prompt.js";
import { guidance } from "../src/guidance.js";
import { buildThemeCss } from "../src/theme/index.js";
import { lightTheme } from "../src/themes/light.js";
import { acmePalette, acmeSlots, acmeOverrides } from "../src/themes/customers/acme.js";

/** D195 — the heading role, the parts of a text style, and where fonts are set. */
const css = emitScaleVarsCSS();
const value = (name: string) => css.match(new RegExp(`${name}: ([^;]+);`))?.[1];

describe("the parts of a text style (D195)", () => {
  it.each(typographyCombos.map((c) => [comboName(c)]))("publishes %s's size, line and weight, as its shorthand has them", (name) => {
    const [, weight, size, line] = value(`--psi-text-${name}`)!.match(/^(\d+) (\S+)\/(\S+) var\(/)!;
    expect(value(`--psi-text-${name}-size`)).toBe(size);
    expect(value(`--psi-text-${name}-line`)).toBe(line);
    expect(value(`--psi-text-${name}-weight`)).toBe(weight);
  });

  it("makes no utility class of a part", () => {
    expect(emitUtilitiesCSS()).not.toMatch(/\.psi-text-[a-z0-9-]*-(size|line|weight)\b/);
  });
});

describe("the heading role (D195)", () => {
  it("is the sans face until something sets it", () => {
    expect(value("--psi-font-heading")).toBe("var(--psi-font-sans)");
  });

  it("has a style for each size and weight of Text, drawn as the sans one but for the face", () => {
    for (const s of ["12-16", "14-20", "16-24", "18-28"]) {
      for (const w of ["regular", "medium"]) {
        expect(value(`--psi-text-heading-${s}-${w}`)).toBe(value(`--psi-text-${s}-${w}`)!.replace("sans", "heading"));
      }
    }
    expect(value("--psi-text-heading-24-32-medium")).toBe("500 1.5rem/2rem var(--psi-font-heading)");
    expect(emitUtilitiesCSS()).toContain(".psi-text-heading-18-28-medium { font: var(--psi-text-heading-18-28-medium); }");
  });

  it("is a theme's to set, and a derived brand's", () => {
    const { css: theme } = buildThemeCss("brand", {
      palette: acmePalette, slots: acmeSlots, overrides: acmeOverrides, fonts: { heading: '"Fraunces", serif' },
    });
    expect(theme).toContain('--psi-font-heading: "Fraunces", serif;');
    expect(isBrandVector({ ...parsePrompt("a calm dark fintech brand"), fonts: { heading: "Fraunces" } })).toBe(true);
  });

  it("is in the DTCG file and the guidance", () => {
    const dtcg = JSON.parse(emitDTCG("light", resolve(lightTheme, defaultPalette, defaultSlots)));
    expect(dtcg.fontFamily.heading).toEqual(dtcg.fontFamily.sans);
    expect(dtcg.typography["heading-14-20-medium"].$value.fontFamily).toBe("{fontFamily.heading}");
    expect(guidance.fonts.roles).toContain("heading");
  });

  it("reaches a part through a text style, declared for the page only, so a nested theme cannot change it (D139)", () => {
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    for (const name of ["dialog-title-font", "inline-alert-title-font", "banner-title-font", "chart-title-font", "table-caption-font", "table-32-header-font"]) {
      expect(scopes.get(`--psi-${name}`), name).toBe("page");
    }
    for (const [component, vars] of Object.entries(componentVars)) {
      for (const [key, v] of Object.entries(vars)) expect(v, `${component}-${key}`).not.toMatch(/--psi-font-(sans|serif|mono|display|heading)/);
    }
  });

  it("names only text styles that exist", () => {
    const names = new Set(typographyCombos.map((c) => `--psi-text-${comboName(c)}`));
    for (const [component, vars] of Object.entries(componentVars)) {
      for (const [key, v] of Object.entries(vars)) {
        for (const [, ref] of v.matchAll(/var\((--psi-text-[a-z0-9-]*\d[a-z0-9-]*)\)/g)) expect(names.has(ref), `${component}-${key}: ${ref}`).toBe(true);
      }
    }
    for (const combo of Object.values(guidance.typographyDefaults)) expect(names.has(`--psi-text-${combo}`), combo).toBe(true);
  });
});

// D189 — "off" as a token: --psi-radius-0 and --psi-transparent, so an app that
// forbids literal values can turn a paint or a rounding off, and Psi's own
// defaults use them.
import { describe, expect, it } from "vitest";
import { componentVars } from "../src/components/registry.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { checkComponentText } from "../src/component-text.js";
import { checkOverrideScopes, checkScopes } from "../src/scope-gate.js";
import { resolve } from "../src/dsl/resolver.js";
import { validateNoScalePrefixShadow } from "../src/dsl/validator.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { customerThemes } from "../src/themes/customers/index.js";
import { lightTheme } from "../src/themes/light.js";
import { radiusScale } from "../src/scales/radius.js";
import { spacingScale } from "../src/scales/spacing.js";
import { guidance } from "../src/guidance.js";
import { emitScaleVarsCSS } from "../scripts/emit-utilities.js";
import { emitDTCG } from "../scripts/emit-dtcg.js";

const light = resolve(lightTheme, defaultPalette, defaultSlots);
const all = Object.entries(componentVars).flatMap(([c, vars]) => Object.entries(vars).map(([k, v]) => [`${c}-${k}`, v] as const));

describe("the off tokens (D189)", () => {
  it("are emitted, the radius with its unit: a bare 0 is a number, which min() and calc() refuse", () => {
    const css = emitScaleVarsCSS();
    expect(css).toContain("    --psi-radius-0: 0px;");
    expect(css).toContain("    --psi-radius-16: 1rem;");
    expect(css).toContain("    --psi-transparent: transparent;");
  });

  it("the DTCG radius group has 0 with its unit, and 16", () => {
    const { radius } = JSON.parse(emitDTCG("light", light)).dimension;
    expect(radius["0"].$value).toBe("0px");
    expect(radius["16"].$value).toBe("1rem");
  });

  it("the scope gate takes --psi-transparent on any colour key", () => {
    const overrides = {
      "card-bg": "var(--psi-transparent)",
      "card-border": "var(--psi-transparent)",
      "nav-tree-item-icon-fg": "var(--psi-transparent)",
      "nav-tree-item-bg-current": "var(--psi-transparent)",
      "card-radius": "var(--psi-radius-0)",
    };
    expect(checkOverrideScopes(overrides, componentVars, lightTheme)).toEqual([]);
    expect(checkScopes(componentVars, lightTheme)).toEqual([]);
  });

  it("a name that only starts like it is still unknown", () => {
    const v = checkOverrideScopes({ "card-bg": "var(--psi-transparent-ish)" }, componentVars, lightTheme);
    expect(v.map((x) => x.token)).toEqual(["--psi-transparent-ish"]);
  });

  it("no semantic token may take the name", () => {
    expect(() => validateNoScalePrefixShadow(["transparent"])).toThrow(/transparent/);
    expect(() => validateNoScalePrefixShadow(["transparent-ish", "bg-primary"])).not.toThrow();
  });

  it("the contrast gate reads it as no paint: text on it is held on the page, and text set to it fails", () => {
    const fails = (o: Record<string, string>) => checkComponentText(light, componentVars, o);
    const literal = fails({ "nav-tree-item-bg-current": "transparent", "nav-tree-item-fg-current": "oklch(0.8 0 0)" });
    const token = fails({ "nav-tree-item-bg-current": "var(--psi-transparent)", "nav-tree-item-fg-current": "oklch(0.8 0 0)" });
    expect(token).toEqual(literal);
    expect(token.failures.map((f) => f.fg)).toContain("--psi-nav-tree-item-fg-current");
    expect(token.unchecked).toEqual([]);
    expect(fails({ "navbar-fg": "var(--psi-transparent)" }).failures.map((f) => f.fg)).toContain("--psi-navbar-fg");
  });

  it("Psi's own defaults write neither literal", () => {
    expect(all.filter(([, v]) => v === "transparent").map(([k]) => k)).toEqual([]);
    expect(all.filter(([k, v]) => /radius$/.test(k) && /^0(px)?$/.test(v)).map(([k]) => k)).toEqual([]);
    for (const [name, theme] of Object.entries(customerThemes)) {
      for (const [k, v] of Object.entries(theme.componentOverrides ?? {})) {
        expect(v === "transparent" || (/radius$/.test(k) && /^0(px)?$/.test(v)), `${name}: ${k}`).toBe(false);
      }
    }
    expect(componentVars.card.bg).toBe("var(--psi-transparent)");
    expect(componentVars["app-shell"]["main-radius"]).toBe("var(--psi-radius-0)");
  });

  it("a colour key set to it stays theme-scoped, so a sub-theme still declares it", () => {
    const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
    expect(scopes.get("--psi-app-shell-bg")).toBe("theme");
    expect(scopes.get("--psi-app-shell-main-radius")).toBe("page");
  });
});

describe("nested corners (D189)", () => {
  const { pairs, rule } = guidance.geometry.nestedCorners;

  it("every pair is outer = inner + padding, with all three on Psi's scales", () => {
    expect(pairs.length).toBeGreaterThan(0);
    for (const { inner, padding, outer } of pairs) {
      expect(outer).toBe(inner + padding);
      expect(radiusScale).toContain(inner);
      expect(radiusScale).toContain(outer);
      expect(spacingScale).toContain(padding);
    }
    expect(pairs).toContainEqual({ inner: 8, padding: 8, outer: 16 });
  });

  it("the rule says so in words", () => {
    expect(rule).toMatch(/outer radius = inner radius \+ padding/i);
  });
});

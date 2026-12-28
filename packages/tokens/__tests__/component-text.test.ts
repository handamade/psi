import { describe, expect, it } from "vitest";
import { checkComponentText, componentTextPairs } from "../src/component-text.js";
import { componentVars } from "../src/components/registry.js";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { buildThemeCss } from "../src/theme/index.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import { deriveTheme } from "../src/generate/index.js";

/** D175 — the contrast gate read semantic pairs only, so a component's text token could point at a colour nobody
 * had checked, as Field's message line did (2.84:1 in light). */

const light = resolve(lightTheme, defaultPalette, defaultSlots);
const surfacesOf = (token: string, vars = componentVars) =>
  componentTextPairs(vars).filter((p) => p.token === token).map((p) => p.surface);
const failuresWith = (overrides: Record<string, string>) =>
  checkComponentText(light, componentVars, overrides).failures.map((f) => `${f.fg} on ${f.bg} ${f.ratio}`);

describe("which surfaces a component's text is checked on", () => {
  it("its own background, when it has a sibling one", () => {
    expect(surfacesOf("tag-danger-fg")).toEqual(["tag-danger-bg"]);
    expect(surfacesOf("tooltip-fg")).toEqual(["tooltip-bg"]);
    expect(surfacesOf("segmented-fg-hover")).toEqual(["segmented-bg-hover"]);
  });

  it("the page and the raised surface, when it has none", () => {
    expect(surfacesOf("field-message-fg")).toEqual(["bg-primary", "bg-secondary"]);
  });

  it("a placeholder on its control", () => {
    for (const c of ["input", "select", "textarea", "combobox"]) {
      expect(surfacesOf(`${c}-placeholder`)).toEqual([`${c}-bg`]);
    }
  });

  it("every fill it is drawn on, where one name does not say it", () => {
    expect(surfacesOf("inline-alert-fg")).toEqual([
      "inline-alert-bg-neutral", "inline-alert-bg-success", "inline-alert-bg-warning", "inline-alert-bg-danger",
    ]);
    expect(surfacesOf("combobox-option-fg")).toEqual(["combobox-popup-bg", "combobox-option-bg-highlight"]);
    expect(surfacesOf("checkbox-check-fg")).toEqual(["checkbox-box-bg-checked"]);
  });

  it("covers every text token of every component, but disabled text and currentColor", () => {
    const covered = new Set(componentTextPairs(componentVars).map((p) => p.token));
    const missing = Object.entries(componentVars).flatMap(([c, vars]) =>
      Object.entries(vars)
        .filter(([k, v]) => /(^|-)fg(-|$)|placeholder$/.test(k) && !/-disabled$/.test(k) && v !== "currentColor")
        .map(([k]) => `${c}-${k}`)
        .filter((t) => !covered.has(t)),
    );
    // D189, D239: held once a theme sets it, not before (nav-tree-tokens.test.ts,
    // prices-tokens.test.ts, which also holds the default on every market tint).
    expect(missing.sort()).toEqual(["nav-tree-item-fg-parent", "price-buy-pip-fg", "price-sell-pip-fg"]);
  });

  it("a new component's text token is checked without being registered", () => {
    expect(surfacesOf("gauge-label-fg", { ...componentVars, gauge: { "label-fg": "var(--psi-fg-tertiary)" } }))
      .toEqual(["bg-primary", "bg-secondary"]);
  });

  it("names only surfaces that exist", () => {
    const names = new Set(Object.entries(componentVars).flatMap(([c, v]) => Object.keys(v).map((k) => `${c}-${k}`)));
    for (const p of componentTextPairs(componentVars)) {
      expect(names.has(p.surface) || p.surface === "bg-primary" || p.surface === "bg-secondary", p.surface).toBe(true);
    }
  });
});

describe("the component text gate", () => {
  const themes = [
    ["light", lightTheme, defaultPalette, defaultSlots, {}],
    ["dark", darkTheme, defaultPalette, defaultSlots, {}],
    ...Object.entries(customerThemes).map(
      ([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots, c.componentOverrides ?? {}] as const,
    ),
  ] as const;

  for (const [name, theme, palette, slots, overrides] of themes) {
    it(`every component's text passes in ${name}`, () => {
      const { failures, unchecked } = checkComponentText(resolve(theme, palette, slots), componentVars, overrides);
      expect(failures).toEqual([]);
      expect(unchecked).toEqual([]);
    });
  }

  it("passes in themes derived from a brand", () => {
    for (const hue of [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]) {
      const pair = deriveTheme({ name: `h${hue}`, hue, chroma: hue % 60 ? "muted" : "electric", mode: "light", radius: 8 });
      for (const m of [pair.light, pair.dark]) {
        expect(checkComponentText(m.resolved, componentVars, {}).failures, `hue ${hue} ${m.mode}`).toEqual([]);
      }
    }
  }, 60_000); // 24 derived themes: over the default 5 s on a loaded machine

  it("refuses a component token pointed at fg-tertiary", () => {
    expect(failuresWith({ "field-message-fg": "var(--psi-fg-tertiary)" })).toEqual([
      "--psi-field-message-fg on --psi-bg-primary 2.84",
      "--psi-field-message-fg on --psi-bg-secondary 2.91",
    ]);
  });

  it("checks a theme's background override against the text on it", () => {
    expect(failuresWith({ "tag-danger-bg": "var(--psi-fill-neutral3)" })[0]).toMatch(/^--psi-tag-danger-fg on --psi-tag-danger-bg 1\./);
  });

  it("checks a literal colour, translucent or not", () => {
    expect(failuresWith({ "input-placeholder": "#aaaaaa" })).toHaveLength(1);
    expect(failuresWith({ "input-placeholder": "#222222" })).toEqual([]);
    expect(failuresWith({ "input-placeholder": "rgb(0 0 0 / 0.3)" })).toHaveLength(1);
  });

  it("names an override it cannot compute, and leaves Psi's own alone", () => {
    const { failures, unchecked } = checkComponentText(light, componentVars, {
      "link-fg": "color-mix(in oklab, red 50%, blue)",
    });
    expect(failures).toEqual([]);
    expect(unchecked).toEqual(["--psi-link-fg"]);
  });

  it("does not check disabled text", () => {
    expect(failuresWith({ "tabs-fg-disabled": "var(--psi-fg-quaternary)" })).toEqual([]);
  });

  it("gateTheme throws a ThemeGateError naming the token", () => {
    const run = () =>
      gateTheme("light", lightTheme, defaultPalette, defaultSlots, { "field-message-fg": "var(--psi-fg-tertiary)" });
    expect(run).toThrow(ThemeGateError);
    expect(run).toThrow(/--psi-field-message-fg on --psi-bg-primary 2\.84 \(need 4\.5\)/);
  });

  it("buildThemeCss warns about an override it could not check", () => {
    const [name, theme] = Object.entries(customerThemes)[0]!;
    const { warnings } = buildThemeCss(`${name}-x`, {
      ...theme,
      componentOverrides: { ...theme.componentOverrides, "link-fg": "color-mix(in oklab, red 50%, blue)" },
    });
    expect(warnings.some((w) => w.includes("--psi-link-fg") && w.includes("contrast"))).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { emitBaseCSS, emitThemeCSS } from "../scripts/emit-css.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { acmePalette, acmeSlots } from "../src/themes/customers/acme.js";
import { emitScaleVarsCSS, emitUtilitiesCSS, emitUtilitiesRoster } from "../scripts/emit-utilities.js";
import { token, slot } from "../src/dsl/builders.js";
import { compactVars } from "../src/components/density.js";
import { componentVars } from "../src/components/registry.js";

describe("emitBaseCSS", () => {
  it("emits palette vars inside @layer psi.base", () => {
    const css = emitBaseCSS(defaultPalette);
    expect(css).toContain("@layer psi.base");
    expect(css).toContain("--psi-palette-obsidian");
    expect(css).toContain("--psi-palette-sapphire");
    expect(css).toContain("oklch(");
  });

  it("base.css declares the full ds layer order before any layer block", () => {
    const css = emitBaseCSS(defaultPalette);
    const firstLayerLine = css.split("\n").find((l) => l.trimStart().startsWith("@layer"));
    expect(firstLayerLine?.trim()).toBe("@layer psi.base, psi.theme, psi.components, psi.utilities;");
  });
});

describe("emitThemeCSS", () => {
  it("emits semantic tokens inside @layer psi.theme", () => {
    const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
    expect(css).toContain("@layer psi.theme");
    expect(css).toContain("--psi-bg-primary");
    expect(css).toContain("--psi-fg-accent");
    expect(css).toContain("--psi-fill-tint-accent");
  });

  it("light theme targets :root and [data-psi-theme='light']", () => {
    const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
    expect(css).toContain(":root");
    expect(css).toContain('[data-psi-theme="light"]');
  });

  it("uses live oklch(from var(...) ...) form for slot-sourced tokens", () => {
    const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
    expect(css).toMatch(/oklch\(from var\(--psi-palette-/);
  });

  it("uses live var() form for ref-sourced tokens", () => {
    const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
    expect(css).toMatch(/oklch\(from var\(--psi-fg-primary\)/);
  });

  it("scopes a customer theme's own palette vars inside its theme selector block", () => {
    const css = emitThemeCSS("acme", lightTheme, acmePalette, acmeSlots, "light");

    // The theme selector for a non-light/dark theme is scoped, not :root.
    const selectorIndex = css.indexOf('[data-psi-theme="acme"]');
    expect(selectorIndex).toBeGreaterThan(-1);

    // Palette vars must be present and land inside the selector block
    // (i.e. after the opening selector, before its closing brace).
    const openBraceIndex = css.indexOf("{", selectorIndex);
    const closeBraceIndex = css.indexOf("\n  }", openBraceIndex);
    const blockBody = css.slice(openBraceIndex, closeBraceIndex);

    expect(css).toContain("--psi-palette-coral: oklch(");
    expect(blockBody).toContain("--psi-palette-coral: oklch(");
  });

  it("emits brand font roles inside the theme block (D29)", () => {
    const css = emitThemeCSS("ember", { bgPrimary: token({ from: slot.canvas }) },
      { emberCanvas: { l: 0.147, c: 0.004, h: 49 } },
      { ink: "emberCanvas", canvas: "emberCanvas", accent: "emberCanvas", success: "emberCanvas", warning: "emberCanvas", danger: "emberCanvas" },
      "dark",
      { fonts: { display: '"Archivo", system-ui, sans-serif', mono: '"IBM Plex Mono", "Courier New", monospace' } });
    expect(css).toContain(`--psi-font-display: "Archivo", system-ui, sans-serif;`);
    expect(css).toContain(`--psi-font-mono: "IBM Plex Mono", "Courier New", monospace;`);
    expect(css).toContain(`[data-psi-theme="ember"]`);
  });

  it("emits brand component-token overrides into the components layer (D34)", () => {
    const css = emitThemeCSS("ember", { bgPrimary: token({ from: slot.canvas }) },
      { emberCanvas: { l: 0.147, c: 0.004, h: 49 } },
      { ink: "emberCanvas", canvas: "emberCanvas", accent: "emberCanvas", success: "emberCanvas", warning: "emberCanvas", danger: "emberCanvas" },
      "dark",
      { componentOverrides: { "card-radius": "0", "button-font": "var(--psi-text-mono-15-24-regular)" } });
    expect(css).toContain(`@layer psi.components {\n  [data-psi-theme="ember"] {`);
    expect(css).toContain("--psi-card-radius: 0;");
    expect(css).toContain("--psi-button-font: var(--psi-text-mono-15-24-regular);");
  });

  it("re-declares, in the overrides block, the page-scoped aliases an override reaches (D139)", () => {
    const css = emitThemeCSS("dusk", { bgPrimary: token({ from: slot.canvas }) },
      { duskCanvas: { l: 0.2, c: 0.01, h: 250 } },
      { ink: "duskCanvas", canvas: "duskCanvas", accent: "duskCanvas", success: "duskCanvas", warning: "duskCanvas", danger: "duskCanvas" },
      "dark",
      { componentOverrides: { "control-radius": "3px" } });
    const block = css.slice(css.indexOf(`[data-psi-theme="dusk"] {`, css.indexOf("@layer psi.components")));
    expect(block).toContain("--psi-control-radius: 3px;");
    expect(block).toContain("--psi-button-radius: var(--psi-control-radius);");
    expect(block).toContain("--psi-tooltip-radius: min(var(--psi-control-radius), var(--psi-radius-6));");
    expect(block).not.toContain("--psi-button-24-height");
    expect(block.indexOf("--psi-control-radius: 3px;")).toBeLessThan(block.indexOf("--psi-button-radius"));
  });

  describe("density over a theme's overrides on the same element (D174)", () => {
    const emit = (componentOverrides: Record<string, string>) =>
      emitThemeCSS("dusk", { bgPrimary: token({ from: slot.canvas }) },
        { duskCanvas: { l: 0.2, c: 0.01, h: 250 } },
        { ink: "duskCanvas", canvas: "duskCanvas", accent: "duskCanvas", success: "duskCanvas", warning: "duskCanvas", danger: "duskCanvas" },
        "dark",
        { componentOverrides });
    const COMPACT = `  [data-psi-theme="dusk"]:where([data-psi-density="compact"]) {`;
    const body = (css: string, open: string) => {
      const at = css.indexOf(open);
      expect(at, open).toBeGreaterThan(-1);
      return css.slice(at, css.indexOf("\n  }", at));
    };

    it("declares every density-managed token the theme reaches again under compact, with compact's value, after the overrides", () => {
      const css = emit({ "control-32-height": "36px", "border-width": "2px", "card-gap": "20px" });
      const managed = compactVars(componentVars);
      const overrides = body(css, `@layer psi.components {\n  [data-psi-theme="dusk"] {`);
      const compact = body(css, COMPACT);
      expect(css.indexOf(COMPACT)).toBeGreaterThan(css.indexOf(`@layer psi.components {\n  [data-psi-theme="dusk"] {`));
      expect(css.indexOf(COMPACT)).toBeLessThan(css.lastIndexOf("}"));
      // The override block itself is as before: the default row, at the theme's specificity.
      expect(overrides).toContain("--psi-card-gap: 20px;");
      expect(overrides).toContain("--psi-button-default-height: var(--psi-button-32-height);");
      expect(overrides).toContain("--psi-segmented-default-line-width: var(--psi-segmented-32-line-width);");
      // Under compact: every managed token the override block declares, and nothing else.
      const declared = [...overrides.matchAll(/(--psi-[a-z0-9-]+):/g)].map((m) => m[1]);
      const again = [...compact.matchAll(/(--psi-[a-z0-9-]+): ([^;]+);/g)].map((m) => [m[1], m[2]] as const);
      expect(again.map(([name]) => name)).toEqual(declared.filter((name) => name in managed));
      for (const [name, value] of again) expect(value, name).toBe(managed[name].compact);
      expect(compact).toContain("--psi-card-gap: var(--psi-space-12);");
      expect(compact).toContain("--psi-button-default-height: var(--psi-button-24-height);");
      expect(compact).toContain("--psi-segmented-default-line-width: var(--psi-segmented-24-line-width);");
      expect(compact).not.toContain("--psi-control-32-height");
      expect(compact).not.toContain("--psi-border-width:");
    });

    it("keeps a theme's own bar height under compact (D225)", () => {
      expect(emit({ "navbar-height": "var(--psi-navbar-56-height)" })).not.toContain("data-psi-density");
      const both = body(emit({ "navbar-height": "40px", "card-gap": "20px" }), COMPACT);
      expect(both).toContain("--psi-card-gap: var(--psi-space-12);");
      expect(both).not.toContain("--psi-navbar-height");
    });

    it("emits no compact block for a theme whose overrides reach no density-managed token", () => {
      const css = emit({ "card-radius": "0", "button-font": "var(--psi-text-mono-15-24-regular)" });
      expect(css).not.toContain("data-psi-density");
    });
  });

  describe("color-scheme (D116)", () => {
    /** The body of the theme's token block: from its selector to its closing brace. */
    const block = (css: string, selector: string) => {
      const open = css.indexOf(`  ${selector} {`);
      expect(open).toBeGreaterThan(-1);
      return css.slice(open, css.indexOf("\n  }", open));
    };

    it("declares light inside the light theme's own block", () => {
      const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");
      expect(block(css, ':root, [data-psi-theme="light"]')).toContain("\n    color-scheme: light;\n");
    });

    it("declares dark inside a dark theme's own block, before its custom properties", () => {
      const css = emitThemeCSS("dark", darkTheme, defaultPalette, defaultSlots, "dark");
      const body = block(css, '[data-psi-theme="dark"]');
      expect(body).toContain("\n    color-scheme: dark;\n");
      expect(body.indexOf("color-scheme")).toBeLessThan(body.indexOf("--psi-"));
    });

    it("declares it once, in the theme layer, never in the component-overrides block", () => {
      const css = emitThemeCSS("ember", { bgPrimary: token({ from: slot.canvas }) },
        { emberCanvas: { l: 0.147, c: 0.004, h: 49 } },
        { ink: "emberCanvas", canvas: "emberCanvas", accent: "emberCanvas", success: "emberCanvas", warning: "emberCanvas", danger: "emberCanvas" },
        "dark",
        { componentOverrides: { "card-radius": "0" } });
      expect(css.match(/color-scheme:/g)).toHaveLength(1);
      expect(css.indexOf("color-scheme")).toBeGreaterThan(css.indexOf("@layer psi.theme"));
      expect(css.indexOf("color-scheme")).toBeLessThan(css.indexOf("@layer psi.components"));
    });
  });
});

describe("base.css assembly no longer bundles customer palettes", () => {
  it("only carries the default palette + scale vars, never a customer's palette names", () => {
    // Mirrors the assembly build.ts performs: emitBaseCSS(defaultPalette) is
    // no longer fed a merge of every theme's palette. Scale vars are appended
    // as their own :root block via string concatenation (no regex surgery).
    const baseCSS =
      emitBaseCSS(defaultPalette) +
      `\n@layer psi.base {\n  :root {\n${emitScaleVarsCSS()}\n  }\n}\n`;

    expect(baseCSS).toContain("--psi-palette-obsidian");

    const acmeOnlyNames = ["charcoal", "cream", "coral", "mint", "gold", "crimson"];
    for (const name of acmeOnlyNames) {
      expect(baseCSS).not.toContain(`--psi-palette-${name}`);
    }
  });
});

describe("tabular numerals (D62)", () => {
  it("emits the numeric-variant scale token", () => {
    expect(emitScaleVarsCSS()).toContain("--psi-font-variant-numeric: tabular-nums;");
  });

  it("emits a .psi-tabular utility bound to the token", () => {
    expect(emitUtilitiesCSS()).toContain(
      ".psi-tabular { font-variant-numeric: var(--psi-font-variant-numeric); }",
    );
  });
});

describe("spacing utility families (D79) — order and structure locked", () => {
  const css = emitUtilitiesCSS();
  const lines = css.split("\n");

  it("gap utilities appear before padding utilities", () => {
    const gapIndex = lines.findIndex((l) => l.includes(".psi-gap-8 {"));
    const paddingIndex = lines.findIndex((l) => l.includes(".psi-p-8 {"));
    expect(gapIndex).toBeGreaterThan(-1);
    expect(paddingIndex).toBeGreaterThan(-1);
    expect(gapIndex).toBeLessThan(paddingIndex);
  });

  it("padding utilities appear before margin utilities", () => {
    const paddingIndex = lines.findIndex((l) => l.includes(".psi-p-8 {"));
    const marginIndex = lines.findIndex((l) => l.includes(".psi-m-8 {"));
    expect(paddingIndex).toBeGreaterThan(-1);
    expect(marginIndex).toBeGreaterThan(-1);
    expect(paddingIndex).toBeLessThan(marginIndex);
  });

  it("within padding group, .psi-p precedes .psi-px precedes .psi-py for the same step", () => {
    const pIndex = lines.findIndex((l) => l.includes(".psi-p-8 {"));
    const pxIndex = lines.findIndex((l) => l.includes(".psi-px-8 {"));
    const pyIndex = lines.findIndex((l) => l.includes(".psi-py-8 {"));
    expect(pIndex).toBeGreaterThan(-1);
    expect(pxIndex).toBeGreaterThan(-1);
    expect(pyIndex).toBeGreaterThan(-1);
    expect(pIndex).toBeLessThan(pxIndex);
    expect(pxIndex).toBeLessThan(pyIndex);
  });

  it("within margin group, .psi-m precedes .psi-mx precedes .psi-my for the same step", () => {
    const mIndex = lines.findIndex((l) => l.includes(".psi-m-8 {"));
    const mxIndex = lines.findIndex((l) => l.includes(".psi-mx-8 {"));
    const myIndex = lines.findIndex((l) => l.includes(".psi-my-8 {"));
    expect(mIndex).toBeGreaterThan(-1);
    expect(mxIndex).toBeGreaterThan(-1);
    expect(myIndex).toBeGreaterThan(-1);
    expect(mIndex).toBeLessThan(mxIndex);
    expect(mxIndex).toBeLessThan(myIndex);
  });

  it("blank line separates gap group from padding group", () => {
    // Find the last gap utility and the first padding utility
    const lastGapIndex = lines.findLastIndex((l) => l.includes(".psi-gap-") && l.includes("{"));
    const firstPaddingIndex = lines.findIndex((l) => l.includes(".psi-p-8 {"));
    expect(lastGapIndex).toBeGreaterThan(-1);
    expect(firstPaddingIndex).toBeGreaterThan(-1);
    // There should be exactly one blank line between them
    expect(lines[lastGapIndex + 1]).toBe("");
  });

  it("blank line separates padding group from margin group", () => {
    // Find the last padding utility and the first margin utility
    const lastPaddingIndex = lines.findLastIndex(
      (l) => (l.includes(".psi-p-") || l.includes(".psi-px-") || l.includes(".psi-py-")) && l.includes("{"),
    );
    const firstMarginIndex = lines.findIndex((l) => l.includes(".psi-m-8 {"));
    expect(lastPaddingIndex).toBeGreaterThan(-1);
    expect(firstMarginIndex).toBeGreaterThan(-1);
    // There should be exactly one blank line between them
    expect(lines[lastPaddingIndex + 1]).toBe("");
  });
});

describe("emitUtilitiesRoster", () => {
  it("lists every class the CSS emits, and nothing it does not", () => {
    const roster = emitUtilitiesRoster();
    const css = emitUtilitiesCSS();
    const inCss = [...css.matchAll(/^\s*\.(psi-[a-z0-9-]+)\s*[,:{]/gm)].map((m) => m[1]);
    expect([...new Set(inCss)].sort()).toEqual(roster.classes);
  });

  it("carries the margin family the eval kept missing", () => {
    expect(emitUtilitiesRoster().classes).toContain("psi-m-0");
  });

  it("describes each family's property and scale", () => {
    const gap = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-gap-*");
    expect(gap).toBeDefined();
    expect(gap!.property).toBe("gap");
    expect(gap!.scale).toContain(24);
  });

  it("says in words what every family is for (D205)", () => {
    for (const f of emitUtilitiesRoster().families) expect(f.description, f.prefix).toMatch(/^[A-Z].{15,}\.$/);
  });

  it("carries the sr-only utility (D80)", () => {
    expect(emitUtilitiesRoster().classes).toContain("psi-sr-only");
  });
});

describe("visually-hidden utility (D80)", () => {
  it("emits .psi-sr-only with both clip and clip-path", () => {
    const css = emitUtilitiesCSS();
    const rule = css.match(/\.psi-sr-only\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    expect(rule![0]).toContain("clip: rect(0 0 0 0)");
    expect(rule![0]).toContain("clip-path: inset(50%)");
    expect(rule![0]).toContain("position: absolute");
  });

  it("registers in the roster with no scale, matching .psi-container", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-sr-only");
    expect(family).toBeDefined();
    expect(family!.scale).toBeNull();
    expect(family!.classes).toEqual(["psi-sr-only"]);
  });
});

describe("foreground-colour utilities (D94)", () => {
  // The resolved JSON is the published list of tokens a consumer can see, so
  // the utilities are checked against it rather than against the theme source
  // the emitter reads. Every theme is checked: a customer theme that grew an
  // fg token of its own would otherwise ship it with no utility.
  const resolvedDir = join(import.meta.dirname, "..", "dist", "resolved");
  const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  const css = emitUtilitiesCSS();

  const fgNames = (file: string) =>
    Object.keys(
      (JSON.parse(readFileSync(join(resolvedDir, file), "utf8")) as { tokens: Record<string, unknown> }).tokens,
    ).filter((n) => /^fg[A-Z]/.test(n));

  it("light.json has the 13 foreground tokens the plan names and the four on-tint inks (D173, D197), and the four market inks (D194)", () => {
    expect(fgNames("light.json")).toHaveLength(21);
  });

  it("emits .psi-fg-<kebab-role> for every fg token of every theme", () => {
    for (const file of readdirSync(resolvedDir).filter((f) => f.endsWith(".json"))) {
      for (const name of fgNames(file)) {
        const role = kebab(name).replace(/^fg-/, "");
        expect(css, `${file}: ${name}`).toContain(`.psi-fg-${role} { color: var(--psi-fg-${role}); }`);
      }
    }
  });

  it("keeps the fg utilities inside @layer psi.utilities", () => {
    const open = css.indexOf("@layer psi.utilities {");
    const first = css.indexOf(".psi-fg-primary ");
    expect(open).toBe(0);
    expect(first).toBeGreaterThan(open);
    // The layer block is the whole file: its closing brace is the last line.
    expect(css.trimEnd().endsWith("}")).toBe(true);
    expect(css.lastIndexOf(".psi-fg-")).toBeLessThan(css.trimEnd().length - 1);
    expect(css.match(/^@layer/gm)).toHaveLength(1);
  });

  it("lists the family in the roster", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-fg-*");
    expect(family?.property).toBe("color");
    expect(family?.classes).toContain("psi-fg-on-accent");
    expect(family?.classes).toHaveLength(21);
  });
});

describe("text link utility (D119)", () => {
  const css = emitUtilitiesCSS();

  it("emits the rest rule: accent colour, an underline that cannot be turned off, inherited font", () => {
    expect(css).toContain(
      ".psi-link { color: var(--psi-link-fg); text-decoration-line: underline; text-decoration-thickness: var(--psi-link-underline-thickness); text-decoration-color: currentColor; text-underline-offset: var(--psi-link-underline-offset); transition: color var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease), text-decoration-thickness var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease); }",
    );
  });

  it("emits hover, focus-visible and current-page rules, current last so it wins on hover", () => {
    const hover = ".psi-link:hover { color: var(--psi-link-fg-hover); text-decoration-thickness: var(--psi-link-underline-thickness-hover); }";
    const focus = ".psi-link:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-link-focus-ring); outline-offset: var(--psi-focus-ring-offset); border-radius: var(--psi-link-radius); }";
    const current = '.psi-link[aria-current="page"] { color: var(--psi-link-fg-current); font-weight: var(--psi-link-font-weight-current); text-decoration-line: none; }';
    expect(css).toContain(hover);
    expect(css).toContain(focus);
    expect(css).toContain(current);
    expect(css.indexOf(current)).toBeGreaterThan(css.indexOf(hover));
  });

  it("sits inside @layer psi.utilities", () => {
    const layerStart = css.indexOf("@layer psi.utilities {");
    expect(layerStart).toBeGreaterThanOrEqual(0);
    expect(css.indexOf(".psi-link {")).toBeGreaterThan(layerStart);
  });

  it("registers in the roster with no scale", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-link");
    expect(family).toMatchObject({
      prefix: "psi-link",
      property: "color, text-decoration, text-underline-offset, transition, outline, font-weight",
      scale: null,
      classes: ["psi-link"],
    });
    expect(emitUtilitiesRoster().classes).toContain("psi-link");
  });
});

describe("struck utility (D153)", () => {
  it("emits .psi-struck as a line-through in the text's own colour", () => {
    const css = emitUtilitiesCSS();
    const rule = css.match(/\.psi-struck\s*\{[^}]*\}/);
    expect(rule).not.toBeNull();
    expect(rule![0]).toContain("text-decoration-line: line-through");
    expect(rule![0]).toContain("text-decoration-thickness: from-font");
    expect(rule![0]).toContain("text-decoration-color: currentColor");
  });

  it("registers in the roster with no scale", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-struck");
    expect(family).toBeDefined();
    expect(family!.scale).toBeNull();
    expect(emitUtilitiesRoster().classes).toContain("psi-struck");
  });
});

describe("own-control utilities (D155)", () => {
  const css = emitUtilitiesCSS();
  const at = (s: string) => {
    const i = css.indexOf(s);
    expect(i, s).toBeGreaterThan(-1);
    return i;
  };

  it("draws the field border and binds the semantic tokens", () => {
    const rule = css.match(/\.psi-control \{[^}]*\}/)![0];
    expect(rule).toContain("position: relative");
    expect(rule).toContain("box-sizing: border-box");
    expect(rule).toContain("border: var(--psi-border-width) solid var(--psi-border-control)");
    expect(rule).toContain("border-radius: var(--psi-control-radius)");
    expect(rule).not.toMatch(/height|padding|font|background/);
  });

  it("orders rest, hover, borderless, error, disabled, focus, so the ring replaces the error edge", () => {
    const order = [
      at(".psi-control {"),
      at("border-color: var(--psi-border-control-hover)"),
      at(".psi-control-borderless {"),
      at("border-color: var(--psi-fg-danger)"),
      at(".psi-control:is(:disabled"),
      at(".psi-control:is(:focus-visible"),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("keeps the hover rule at one class of specificity, so error and borderless outrank it", () => {
    expect(css).toContain(".psi-control:where(:hover:not(");
  });

  it("draws the shared ring in --psi-border-focus, and one ring when the input is inside the box", () => {
    const focus = css.match(/\.psi-control:is\(:focus-visible[^{]*\{[^}]*\}/)![0];
    expect(focus).toContain(":has(.psi-control-input:focus-visible)");
    expect(focus).toContain("outline: var(--psi-focus-ring-width) solid var(--psi-border-focus)");
    expect(focus).toContain("outline-offset: var(--psi-focus-ring-offset-inset)");
    expect(focus).toContain("border-color: transparent");
    expect(css).toContain(".psi-control .psi-control-input:focus-visible { outline: var(--psi-focus-ring-width) solid transparent; }");
    expect(css).not.toMatch(/^\s*\.psi-control-input:focus-visible/m);
  });

  it("keeps an aria-disabled box's ring at 3:1: 0.7 at least while it shows, after the fade (D191, D215)", () => {
    const rule = css.match(/\.psi-control:is\(\[aria-disabled[^{]*:focus-visible[^{]*\{ opacity: max\(0\.7, var\(--psi-disabled-opacity\)\); \}/)?.[0];
    expect(rule).toBeDefined();
    expect(rule).toContain(':has(.psi-control-input[aria-disabled="true"])');
    expect(css.indexOf(rule!)).toBeGreaterThan(css.indexOf(".psi-control:is(:disabled"));
  });

  it("dims the cursor on a disabled input, whether or not a box wraps it", () => {
    expect(css).toContain('.psi-control-input:is(:disabled, [aria-disabled="true"]) { cursor: not-allowed; }');
  });

  it("draws no second ring in forced colours, which paint a transparent outline (D179)", () => {
    const forced = ".psi-control .psi-control-input:focus-visible { outline: none; }";
    expect(css.lastIndexOf("@media (forced-colors: active) {", at(forced))).toBeGreaterThan(at("solid transparent"));
  });

  it("fades a box that is off with the shared token, and greys it at full strength in forced colours (D215)", () => {
    const off = [...css.matchAll(/^\s*(\.psi-control:is\(:disabled[^{]*?)( \*)? \{ ([^}]*) \}/gm)].map((m) => [m[2] ?? "", m[3]]);
    expect(off).toEqual([
      ["", "opacity: var(--psi-disabled-opacity); cursor: not-allowed;"],
      ["", "opacity: 1 !important; border-color: GrayText !important; color: GrayText !important;"],
      [" *", "color: inherit !important;"],
    ]);
    expect(css.lastIndexOf("@media (forced-colors: active) {", at("GrayText"))).toBeGreaterThan(at("cursor: not-allowed"));
  });

  it("registers the three classes in the roster", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-control");
    expect(family?.classes).toEqual(["psi-control", "psi-control-borderless", "psi-control-input"]);
    expect(family?.scale).toBeNull();
  });
});

describe("focus-ring utilities (D179)", () => {
  const css = emitUtilitiesCSS();

  it("draw the shared ring on :focus-visible, outside or inside, and nothing at rest", () => {
    const outside = ".psi-focus-ring:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset); }";
    const inside = ".psi-focus-ring-inset:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset-inset); }";
    expect(css).toContain(outside);
    expect(css).toContain(inside);
    expect(css.indexOf(inside)).toBeGreaterThan(css.indexOf(outside));
    expect(css).not.toMatch(/\.psi-focus-ring(-inset)? \{/);
  });

  it("register in the roster", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-focus-ring");
    expect(family).toMatchObject({
      prefix: "psi-focus-ring",
      property: "outline, outline-offset",
      scale: null,
      classes: ["psi-focus-ring", "psi-focus-ring-inset"],
    });
  });
});

describe("popup utility (D179)", () => {
  it("draws the popup surface from the shared tokens, and sets no font, size, position or overflow", () => {
    const rule = emitUtilitiesCSS().match(/\.psi-popup \{([^}]*)\}/)![1].trim();
    expect(rule).toBe(
      "padding: var(--psi-popup-padding); border: var(--psi-border-width) solid var(--psi-popup-border); border-radius: var(--psi-popup-radius); background: var(--psi-popup-bg); color: var(--psi-popup-fg); box-shadow: var(--psi-popup-shadow);",
    );
  });

  it("registers in the roster", () => {
    const family = emitUtilitiesRoster().families.find((f) => f.prefix === "psi-popup");
    expect(family).toMatchObject({
      prefix: "psi-popup",
      property: "padding, border, border-radius, background, color, box-shadow",
      scale: null,
      classes: ["psi-popup"],
    });
  });
});

// D219 — a token that split off an older one follows it where the part uses it,
// so a value an app sets on the part itself still reaches what it reached.
import { describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { componentVars } from "../src/components/registry.js";
import { compactVars } from "../src/components/density.js";
import { classifyComponentTokens } from "../src/emit/component-scope.js";
import { SPLIT_TOKENS } from "../src/emit/split-tokens.js";
import { checkComponentText } from "../src/component-text.js";
import { checkOverrideScopes } from "../src/scope-gate.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { emitThemeCSS } from "../src/emit/css.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { SHARED_COLOURS } from "./fixtures/shared-colours.js";

const packages = join(import.meta.dirname, "..", "..");
const scopes = classifyComponentTokens(componentVars, Object.keys(lightTheme));
const registry = new Map<string, string>(Object.entries(componentVars).flatMap(([component, vars]) =>
  Object.entries(vars).map(([key, value]) => [`--psi-${component}-${key}`, value] as const)));
const stylesheets = globSync("{react,charts}/src/**/*.css", { cwd: packages }).map((f) => ({ f, css: readFileSync(join(packages, f), "utf8") }));

describe("split tokens (D219)", () => {
  it("components.css gives them no value of their own, on every theme", () => {
    const css = emitComponentVarsCSS("nav-tree", componentVars["nav-tree"]!);
    const themed = css.slice(css.indexOf(":where(:root, [data-psi-theme])"));
    expect(themed).toContain("--psi-nav-tree-item-fg-parent: initial;");
    expect(themed).toContain("--psi-nav-tree-item-bg-current-hover: initial;");
    expect(themed).toContain("--psi-nav-tree-item-fg-current: var(--psi-fg-primary);");
  });

  it("the registry says which older token each follows, and density leaves them alone", () => {
    const managed = compactVars(componentVars);
    for (const [name, older] of Object.entries(SPLIT_TOKENS)) {
      expect(registry.get(name), name).toBe(`var(${older})`);
      expect(registry.has(older), older).toBe(true);
      expect(scopes.get(name), name).toBe("theme");
      expect(name in managed, name).toBe(false);
    }
  });

  it("every part that reads one reads the older token after it", () => {
    expect(stylesheets.length).toBeGreaterThan(50);
    for (const [name, older] of Object.entries(SPLIT_TOKENS)) {
      const reads = stylesheets.flatMap(({ f, css }) => [...css.matchAll(new RegExp(`var\\(\\s*${name}(?![\\w-])[^;]*`, "g"))].map((m) => ({ f, text: m[0] })));
      expect(reads.length, `${name} is read nowhere`).toBeGreaterThan(0);
      for (const { f, text } of reads) expect(text.replace(/\s+/g, " "), f).toContain(`var(${name}, var(${older}))`);
    }
  });

  it("a colour that takes another component token's value is a split, or is listed as shared", () => {
    const reading = [...registry].filter(([name, value]) => scopes.get(name) === "theme"
      && [...value.matchAll(/var\((--psi-[\w-]+)/g)].some((m) => registry.has(m[1]!))).map(([name]) => name);
    // A name missing here is a new token. Did a part paint with the older token
    // until now? Then put the new one in SPLIT_TOKENS and read it with its
    // fallback: an app may set the older one on the part itself. If the part or
    // what it paints is new, add the name to the fixture.
    expect(reading.filter((name) => !(name in SPLIT_TOKENS) && !SHARED_COLOURS.has(name))).toEqual([]);
    expect([...SHARED_COLOURS].filter((name) => !reading.includes(name) || name in SPLIT_TOKENS)).toEqual([]);
  });
});

describe("the contrast gate reads a split token as the part does (D219)", () => {
  const light = resolve(lightTheme, defaultPalette, defaultSlots);
  const failing = (overrides: Record<string, string>) => {
    const { failures, unchecked } = checkComponentText(light, componentVars, overrides);
    return [...failures.map((f) => `${f.fg} on ${f.bg}`), ...unchecked];
  };
  const pale = "oklch(0.8 0 0)";

  it("not set, or set to initial, it is the older token", () => {
    const frame = { "app-shell-frame-bg": "var(--psi-bg-inverted)", "nav-tree-item-fg-current": pale };
    const parent = "--psi-nav-tree-item-fg-parent on --psi-app-shell-frame-bg";
    expect(failing(frame)).not.toContain(parent);
    expect(failing({ ...frame, "nav-tree-item-fg-parent": "initial" })).toEqual(failing(frame));
    expect(failing({ ...frame, "nav-tree-item-fg-current": "var(--psi-fg-primary)" })).toContain(parent);
  });

  it("a theme's value that names a split token is written with the older one after it", () => {
    const css = emitThemeCSS("own", lightTheme, defaultPalette, defaultSlots, "light", {
      componentOverrides: { "nav-tree-item-bg-current-hover": "initial", "nav-tree-chevron-fg": "var(--psi-nav-tree-item-fg-parent)" },
    });
    expect(css).toContain("--psi-nav-tree-chevron-fg: var(--psi-nav-tree-item-fg-parent, var(--psi-nav-tree-item-fg-current));");
    expect(css).toContain("--psi-nav-tree-item-bg-current-hover: initial;");
  });

  it("a theme's older token may take its own split token's value, with no cycle", () => {
    const css = emitThemeCSS("own", lightTheme, defaultPalette, defaultSlots, "light", {
      componentOverrides: {
        "nav-tree-item-fg-parent": "var(--psi-fg-accent)",
        "nav-tree-chevron-fg": "var(--psi-nav-tree-item-fg-parent)",
        "nav-tree-item-fg-current": "var(--psi-nav-tree-chevron-fg)",
      },
    });
    expect(css).toContain("--psi-nav-tree-chevron-fg: var(--psi-nav-tree-item-fg-parent);");
    expect(css).toContain("--psi-nav-tree-item-fg-current: var(--psi-nav-tree-chevron-fg);");
  });

  it("the copy a direction preset reads has the fallback too", () => {
    const css = emitThemeCSS("own", lightTheme, defaultPalette, defaultSlots, "light", {
      componentOverrides: { "table-up-fg": "var(--psi-nav-tree-item-fg-parent)" },
    });
    expect(css.match(/table-up-fg: var\(--psi-nav-tree-item-fg-parent, var\(--psi-nav-tree-item-fg-current\)\);/g)).toHaveLength(2);
  });

  it("initial binds nothing the scope gate refuses", () => {
    expect(checkOverrideScopes({ "nav-tree-item-fg-parent": "initial" }, componentVars, lightTheme)).toEqual([]);
  });
});

import { describe, it, expect } from "vitest";
import { componentVars } from "../src/components/registry.js";
import { snap, deriveCompact, compactVars, SPACE_SCALE } from "../src/components/density.js";
import { emitDensityCSS } from "../scripts/emit-components.js";
import { guidance } from "../src/guidance.js";
import { sizeScale } from "../src/scales/sizes.js";

describe("D174 default-size aliases", () => {
  const cases = [
    ["button", 32, ["height", "padding-inline", "padding-inline-icon", "gap", "font", "icon-size"]],
    ["input", 32, ["height", "padding-inline", "font"]],
    ["select", 32, ["height", "padding-inline", "padding-inline-end", "chevron-offset", "font"]],
    ["file-input", 32, ["height", "padding-inline", "font"]],
    ["number-input", 32, ["height", "padding-inline", "font"]],
    ["segmented", 32, ["height", "padding-x", "font", "inset", "line-width"]],
    ["table", 40, ["row-height", "cell-padding-x", "font", "header-font", "select-hit-inset", "select-align"]],
    ["tabs", 40, ["height", "padding-x"]],
  ] as const;

  for (const [component, size, keys] of cases) {
    it(`${component}: default-* aliases the ${size} row, and a 24 row exists`, () => {
      const v = componentVars[component];
      for (const key of keys) {
        expect(v[`default-${key}`]).toBe(`var(--psi-${component}-${size}-${key})`);
        expect(v[`24-${key}`], `${component}-24-${key}`).toBeDefined();
      }
    });
  }

  it("adds Table's 24 row and per-size fonts, unchanged at 32/40/48", () => {
    const t = componentVars.table;
    expect(t["24-row-height"]).toBe("var(--psi-control-24-height)");
    expect(t["24-cell-padding-x"]).toBe("var(--psi-control-24-padding-inline)");
    expect(t["24-font"]).toBe("var(--psi-text-12-16-regular)");
    expect(t["24-header-font"]).toBe("var(--psi-text-heading-12-16-medium)");
    // The 24 row's checkbox label is the row's height: (24 - 16) / 2 - 1 = 3.
    expect(t["24-select-hit-inset"]).toBe(
      "calc((var(--psi-table-24-row-height) - var(--psi-space-16)) / 2 - var(--psi-border-width))",
    );
    expect(t["24-select-align"]).toBe("middle");
    for (const size of [32, 40, 48]) {
      expect(t[`${size}-select-hit-inset`]).toBe("0px");
      expect(t[`${size}-select-align`]).toBe("baseline");
      expect(t[`${size}-font`]).toBe("var(--psi-text-14-20-regular)");
      expect(t[`${size}-header-font`]).toBe("var(--psi-text-heading-14-20-medium)");
    }
  });

  it("adds Tabs' 24 row, Skeleton's default height, Field's label font and NavTree's item height", () => {
    expect(componentVars.tabs["24-height"]).toBe("var(--psi-control-24-height)");
    expect(componentVars.tabs["24-padding-x"]).toBe("var(--psi-control-24-padding-inline)");
    expect(componentVars.skeleton["default-height"]).toBe("var(--psi-control-40-height)");
    expect(componentVars.field["label-font"]).toBe("var(--psi-control-32-font)");
    expect(componentVars["nav-tree"]["item-height"]).toBe("var(--psi-size-32)");
  });

  it("gives Combobox no default aliases (it is outside compact)", () => {
    expect(Object.keys(componentVars.combobox).some((k) => k.startsWith("default-"))).toBe(false);
  });
});

describe("D174 geometry law", () => {
  const g = guidance.geometry;
  const n = g.sizes.length;
  const fontPx = (t: string) => Number(t.split("-")[0]);

  it("heights are the size scale", () => {
    expect(g.sizes).toEqual([...sizeScale]);
  });
  it("label padding ÷ height rises, within 0.33–0.42", () => {
    const r = g.sizes.map((h, i) => g.label.paddingInline[i] / h);
    for (let i = 1; i < n; i++) expect(r[i]).toBeGreaterThan(r[i - 1]);
    for (const x of r) { expect(x).toBeGreaterThanOrEqual(0.33); expect(x).toBeLessThanOrEqual(0.42); }
  });
  it("font ÷ height falls, within 0.375–0.5", () => {
    const r = g.sizes.map((h, i) => fontPx(g.label.font[i]) / h);
    for (let i = 1; i < n; i++) expect(r[i]).toBeLessThan(r[i - 1]);
    for (const x of r) { expect(x).toBeGreaterThanOrEqual(0.375); expect(x).toBeLessThanOrEqual(0.5); }
  });
  it("gap is 4 at 24 and 8 above", () => {
    expect(g.label.gap).toEqual([4, 8, 8, 8]);
  });
  it("value padding never exceeds label padding", () => {
    g.value.paddingInline.forEach((p, i) => expect(p).toBeLessThanOrEqual(g.label.paddingInline[i]));
  });
});

describe("D174 derivation", () => {
  it("snaps to the nearest step, ties down", () => {
    expect(snap(18, SPACE_SCALE)).toBe(16);
    expect(snap(9, SPACE_SCALE)).toBe(8);
    expect(snap(4.5, SPACE_SCALE)).toBe(4);
    expect(snap(6, SPACE_SCALE)).toBe(6);
    expect(snap(24, sizeScale)).toBe(24);
  });
  it("rule 1 moves a ramp row to 24; rule 2 scales by 0.75", () => {
    expect(deriveCompact("var(--psi-button-32-height)")).toBe("var(--psi-button-24-height)");
    expect(deriveCompact("var(--psi-control-40-height)")).toBe("var(--psi-control-24-height)");
    expect(deriveCompact("var(--psi-space-24)")).toBe("var(--psi-space-16)");
    expect(deriveCompact("var(--psi-size-32)")).toBe("var(--psi-size-24)");
    expect(() => deriveCompact("16rem")).toThrow();
  });

  const c = compactVars(componentVars);
  it("matches the spec's table", () => {
    const expected: Record<string, string> = {
      "--psi-button-default-height": "var(--psi-button-24-height)",
      "--psi-table-default-row-height": "var(--psi-table-24-row-height)",
      "--psi-table-default-font": "var(--psi-table-24-font)",
      "--psi-tabs-default-height": "var(--psi-tabs-24-height)",
      "--psi-skeleton-default-height": "var(--psi-control-24-height)",
      "--psi-field-label-font": "var(--psi-control-24-font)",
      "--psi-field-label-height": "16px",
      "--psi-field-gap": "var(--psi-space-4)",
      "--psi-field-column-gap": "var(--psi-space-8)",
      "--psi-nav-tree-item-height": "var(--psi-size-24)",
      "--psi-nav-tree-icon-gap": "var(--psi-space-6)",
      "--psi-app-shell-main-padding-inline": "var(--psi-space-16)",
      "--psi-app-shell-main-padding-block": "var(--psi-space-16)",
      "--psi-app-shell-sidebar-padding": "var(--psi-space-6)",
      "--psi-card-gap": "var(--psi-space-12)",
      "--psi-surface-padding": "var(--psi-space-16)",
    };
    for (const [name, value] of Object.entries(expected)) expect(c[name]?.compact, name).toBe(value);
  });
  it("covers every default-* alias, and every rule-1 target exists", () => {
    const all = Object.entries(componentVars).flatMap(([comp, vars]) =>
      Object.keys(vars).map((k) => `--psi-${comp}-${k}`));
    for (const name of all.filter((n) => /-default-/.test(n))) expect(c[name], name).toBeDefined();
    const names = new Set(all);
    for (const { compact } of Object.values(c)) {
      const ref = /^var\((--psi-(?!space-|size-|control-|text-)[a-z0-9-]+)\)$/.exec(compact)?.[1];
      if (ref) expect(names.has(ref), ref).toBe(true);
    }
  });
  it("re-declares tokens that depend on a compact token, with their own value both ways", () => {
    for (const name of ["--psi-panel-padding", "--psi-toolbar-action-offset", "--psi-navbar-brand-inset"]) {
      const own = Object.entries(componentVars).flatMap(([comp, vars]) =>
        Object.entries(vars).map(([k, v]) => [`--psi-${comp}-${k}`, v] as const)).find(([n]) => n === name)?.[1];
      expect(own, name).toBeDefined();
      expect(c[name], name).toEqual({ compact: own, default: own });
    }
    expect(c["--psi-panel-padding"].compact).toBe("var(--psi-surface-padding)");
  });
  it("leaves no token that references a compact token out of the result", () => {
    for (const [comp, vars] of Object.entries(componentVars)) {
      for (const [k, v] of Object.entries(vars)) {
        const refs = [...v.matchAll(/var\((--psi-[a-z0-9-]+)\)/g)].map((m) => m[1]);
        if (refs.some((r) => r in c)) expect(c[`--psi-${comp}-${k}`], `--psi-${comp}-${k}`).toBeDefined();
      }
    }
  });
  it("label height is the line height of the compact label font", () => {
    expect(c["--psi-field-label-height"].compact).toBe("16px"); // text-12-16: 16px line
    expect(c["--psi-field-label-height"].default).toBe("20px");
  });
});

describe("D174 density CSS", () => {
  const css = emitDensityCSS();
  it("declares compact values under the attribute, then default values for nesting", () => {
    const compactAt = css.indexOf(':where([data-psi-density="compact"])');
    const defaultAt = css.indexOf(':where([data-psi-density="default"])');
    expect(compactAt).toBeGreaterThan(-1);
    expect(defaultAt).toBeGreaterThan(compactAt);
    expect(css.slice(compactAt, defaultAt)).toContain("--psi-card-gap: var(--psi-space-12);");
    expect(css.slice(defaultAt)).toContain("--psi-card-gap: var(--psi-space-16);");
    expect(css.slice(defaultAt)).toContain("--psi-button-default-height: var(--psi-button-32-height);");
    expect(css.slice(compactAt, defaultAt)).toContain("--psi-panel-padding: var(--psi-surface-padding);");
    expect(css.slice(defaultAt)).toContain("--psi-panel-padding: var(--psi-surface-padding);");
    expect(css.startsWith("@layer psi.components {")).toBe(true);
  });
});

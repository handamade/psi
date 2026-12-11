import { describe, it, expect } from "vitest";
import { componentVars } from "../src/components/registry.js";

describe("D174 default-size aliases", () => {
  const cases = [
    ["button", 32, ["height", "padding-inline", "padding-inline-icon", "gap", "font", "icon-size"]],
    ["input", 32, ["height", "padding-inline", "font"]],
    ["select", 32, ["height", "padding-inline", "padding-inline-end", "chevron-offset", "font"]],
    ["file-input", 32, ["height", "padding-inline", "font"]],
    ["segmented", 32, ["height", "padding-x", "font"]],
    ["table", 40, ["row-height", "cell-padding-x", "font", "header-font"]],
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
    expect(t["24-header-font"]).toBe("var(--psi-text-12-16-medium)");
    for (const size of [32, 40, 48]) {
      expect(t[`${size}-font`]).toBe("var(--psi-text-14-20-regular)");
      expect(t[`${size}-header-font`]).toBe("var(--psi-text-14-20-medium)");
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

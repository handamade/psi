import { describe, it, expect } from "vitest";
import { popupVars } from "../src/components/popup.js";
import { tooltipVars } from "../src/components/tooltip.js";
import { menuVars } from "../src/components/menu.js";
import { comboboxVars } from "../src/components/combobox.js";
import { componentVars } from "../src/components/registry.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";

describe("popup tokens (D131, D179)", () => {
  it("declares the surface every popup shares, its maximum height and how much it grows", () => {
    expect(popupVars).toEqual({
      bg: "var(--psi-surface-bg)",
      fg: "var(--psi-fg-primary)",
      border: "var(--psi-surface-border)",
      radius: "var(--psi-surface-radius)",
      padding: "var(--psi-space-4)",
      shadow: "var(--psi-shadow-overlay)",
      "max-height": "320px",
      "open-scale": "0.9",
    });
  });

  it("a hint grows less than a menu (D231)", () => {
    expect(Number(tooltipVars["open-scale"])).toBeGreaterThan(Number(popupVars["open-scale"]));
    expect(Number(tooltipVars["open-scale"])).toBeLessThan(1);
  });

  it.each(["bg", "border", "radius", "padding", "shadow", "max-height"])(
    "Menu and Combobox alias %s, so one override retunes both",
    (key) => {
      expect(menuVars[key]).toBe(`var(--psi-popup-${key})`);
      expect(comboboxVars[`popup-${key}`]).toBe(`var(--psi-popup-${key})`);
    },
  );

  it("the text of Menu's items and Combobox's options is fg, so it follows bg (D179)", () => {
    for (const fg of [menuVars.fg, menuVars["item-fg"], comboboxVars["option-fg"], comboboxVars["option-check-fg"]])
      expect(fg).toBe("var(--psi-popup-fg)");
  });

  it("is registered, so the scope gate and the emitters see it", () => {
    expect(componentVars.popup).toBe(popupVars);
  });

  it("emits --psi-popup-max-height", () => {
    expect(emitComponentVarsCSS("popup", popupVars)).toContain("--psi-popup-max-height: 320px");
  });

  it("Menu aliases it rather than holding a value of its own", () => {
    expect(menuVars["max-height"]).toBe("var(--psi-popup-max-height)");
    expect(emitComponentVarsCSS("menu", menuVars)).toContain(
      "--psi-menu-max-height: var(--psi-popup-max-height)",
    );
  });

  it("max-height carries no -fg/-bg/-border segment, so it stays out of the colour gates", async () => {
    const { keyGroup } = await import("../src/scopes.js");
    expect(keyGroup("max-height")).toBeUndefined();
  });
});

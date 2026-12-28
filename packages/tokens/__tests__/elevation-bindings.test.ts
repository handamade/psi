import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { componentVars } from "../src/components/registry.js";

const css = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../react/src/${path}`, import.meta.url)), "utf8");

/** D161: [component, token key, level, CSS file, a declaration the file must hold]. */
const bindings = [
  ["toast", "shadow", "overlay", "Toast/toast.module.css", "box-shadow: var(--psi-toast-shadow);"],
  ["tooltip", "shadow", "overlay", "Tooltip/tooltip.module.css", "box-shadow: var(--psi-tooltip-shadow);"],
  ["dialog", "shadow", "modal", "Dialog/dialog.module.css", "box-shadow: var(--psi-dialog-shadow);"],
  ["panel", "shadow", "raised", "Panel/panel.module.css", "box-shadow: var(--psi-panel-shadow);"],
  ["switch", "thumb-shadow", "raised", "Switch/switch.module.css", "box-shadow: var(--psi-switch-thumb-shadow);"],
  ["card", "hover-shadow", "raised", "Card/card.module.css", "box-shadow: var(--_psi-card-ring), var(--psi-card-hover-shadow);"],
] as const;

describe("components bind an elevation level (D161)", () => {
  for (const [component, key, level, file, declaration] of bindings) {
    it(`--psi-${component}-${key} is the ${level} level, and ${file} binds it`, () => {
      expect(componentVars[component][key]).toBe(`var(--psi-shadow-${level})`);
      expect(css(file)).toContain(declaration);
    });
  }

  it("gives every popup the overlay level through --psi-popup-shadow (D179)", () => {
    expect(componentVars.popup.shadow).toBe("var(--psi-shadow-overlay)");
    expect(componentVars.menu.shadow).toBe("var(--psi-popup-shadow)");
    expect(componentVars.combobox["popup-shadow"]).toBe("var(--psi-popup-shadow)");
    expect(componentVars.popover.shadow).toBe("var(--psi-popup-shadow)");
    expect(css("Popover/popover.module.css")).toContain("box-shadow: var(--psi-popover-shadow);");
    expect(css("Menu/menu.module.css")).toContain("box-shadow: var(--psi-menu-shadow);");
    expect(css("Combobox/combobox.module.css")).toContain("box-shadow: var(--psi-combobox-popup-shadow);");
  });

  it("lifts a Card's shadow with its transform", () => {
    const card = css("Card/card.module.css");
    expect(card).toMatch(/\.hoverLift \{ transition: transform [^;]*, box-shadow var\(--psi-motion-emphasis-duration\) var\(--psi-motion-emphasis-ease\), scale [^;]*; \}/);
    expect(card).toMatch(/\.hoverLift:hover:has\([^{]*,\n\.hoverLift:has\([^{]*:focus-visible\),\n[^{]* \.hoverLift \{ transform: translateY\(-6px\); box-shadow: var\(--_psi-card-ring\), var\(--psi-card-hover-shadow\); \}/);
  });

  it("leaves no literal shadow on Switch's thumb", () => {
    expect(css("Switch/switch.module.css")).not.toMatch(/rgba\(/);
  });
});

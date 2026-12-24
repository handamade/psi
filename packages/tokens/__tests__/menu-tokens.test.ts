import { describe, it, expect } from "vitest";
import { menuVars } from "../src/components/menu.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";

describe("menu tokens", () => {
  it("declares the D53 tokens bound to gated semantics", () => {
    expect(menuVars).toEqual({
      // D179: the surface is the shared popup family's.
      bg: "var(--psi-popup-bg)",
      border: "var(--psi-popup-border)",
      radius: "var(--psi-popup-radius)",
      padding: "var(--psi-popup-padding)",
      fg: "var(--psi-popup-fg)",
      "item-bg": "var(--psi-transparent)",
      "item-bg-hover": "var(--psi-fill-neutral3)",
      "item-bg-active": "var(--psi-fill-neutral4)",
      "item-fg": "var(--psi-popup-fg)",
      "item-fg-danger": "var(--psi-fg-danger-on-tint)",
      "item-fg-disabled": "var(--psi-fg-quaternary)",
      "separator-border": "var(--psi-border-faint)",
      "focus-ring": "var(--psi-border-focus)",
      "text-fg": "var(--psi-fg-secondary)",
      "max-height": "var(--psi-popup-max-height)",
      shadow: "var(--psi-popup-shadow)",
      // D196
      font: "var(--psi-text-14-20-regular)",
      "item-padding-block": "var(--psi-space-8)",
      "item-padding-inline": "var(--psi-space-12)",
      "tick-gap": "var(--psi-space-8)",
      // D204
      "chevron-fg": "var(--psi-fg-secondary)",
    });
  });

  it("emits --psi-menu-* custom properties", () => {
    const css = emitComponentVarsCSS("menu", menuVars);
    expect(css).toContain("--psi-menu-bg: var(--psi-popup-bg)");
    expect(css).toContain("--psi-menu-radius: var(--psi-popup-radius)");
    expect(css).toContain("--psi-menu-item-bg-hover: var(--psi-fill-neutral3)");
    expect(css).toContain("--psi-menu-item-fg-danger: var(--psi-fg-danger-on-tint, var(--psi-fg-danger))");
    expect(css).toContain("--psi-menu-separator-border: var(--psi-border-faint)");
  });
});

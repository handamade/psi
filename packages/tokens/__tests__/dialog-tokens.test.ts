import { describe, it, expect } from "vitest";
import { dialogVars } from "../src/components/dialog.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";

describe("dialog tokens", () => {
  it("declares the D50/D51 tokens bound to gated semantics", () => {
    expect(dialogVars).toEqual({
      bg: "var(--psi-surface-bg)",
      border: "var(--psi-surface-border)",
      radius: "var(--psi-surface-radius)",
      backdrop: "var(--psi-scrim-heavy)",
      fg: "var(--psi-fg-primary)",
      "title-fg": "var(--psi-fg-primary)",
      "title-font": "var(--psi-text-heading-18-28-medium)", // D195
      "description-fg": "var(--psi-fg-secondary)",
      "focus-ring": "var(--psi-border-focus)",
      // D161: a modal, drawers included.
      shadow: "var(--psi-shadow-modal)",
      // D196
      padding: "var(--psi-space-24)",
      gap: "var(--psi-space-16)",
      "header-gap": "var(--psi-space-12)",
      "heading-gap": "var(--psi-space-4)",
      "footer-gap": "var(--psi-space-8)",
      // D201
      edge: "color-mix(in oklab, currentColor 40%, transparent)",
      "text-max-width": "640px",
    });
  });

  it("emits --psi-dialog-* custom properties", () => {
    const css = emitComponentVarsCSS("dialog", dialogVars);
    expect(css).toContain("--psi-dialog-bg: var(--psi-surface-bg)");
    expect(css).toContain("--psi-dialog-radius: var(--psi-surface-radius)");
    expect(css).toContain("--psi-dialog-backdrop: var(--psi-scrim-heavy)");
    expect(css).toContain("--psi-dialog-fg: var(--psi-fg-primary)");
  });
});

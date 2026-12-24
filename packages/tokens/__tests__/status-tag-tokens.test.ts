import { describe, expect, it } from "vitest";
import { componentVars } from "../src/components/registry.js";
import { tagVars } from "../src/components/tag.js";
import { checkScopes } from "../src/scope-gate.js";
import { lightTheme } from "../src/themes/light.js";

describe("status-tag tokens (D173)", () => {
  it("declares bg, fg and glyph for the four statuses, tinted and solid", () => {
    expect(componentVars["status-tag"]).toEqual({
      "neutral-bg": "var(--psi-fill-tint-neutral-strong)",
      "neutral-fg": "var(--psi-fg-primary)",
      "neutral-glyph": "var(--psi-fg-primary)",
      "success-bg": "var(--psi-fill-success)",
      "success-fg": "var(--psi-fg-static-white)",
      "success-glyph": "var(--psi-fg-static-white)",
      "warning-bg": "var(--psi-fill-warning)",
      "warning-fg": "var(--psi-fg-static-black)",
      "warning-glyph": "var(--psi-fg-static-black)",
      "danger-bg": "var(--psi-fill-danger)",
      "danger-fg": "var(--psi-fg-static-white)",
      "danger-glyph": "var(--psi-fg-static-white)",
      "neutral-subtle-bg": "var(--psi-fill-tint-neutral)",
      "neutral-subtle-fg": "var(--psi-fg-secondary)",
      "neutral-subtle-glyph": "var(--psi-fg-secondary)",
      "success-subtle-bg": "var(--psi-fill-tint-success)",
      "success-subtle-fg": "var(--psi-fg-success-on-tint)",
      "success-subtle-glyph": "var(--psi-fg-success-on-tint)",
      "warning-subtle-bg": "var(--psi-fill-tint-warning)",
      "warning-subtle-fg": "var(--psi-fg-warning-on-tint)",
      "warning-subtle-glyph": "var(--psi-fg-warning-on-tint)",
      "danger-subtle-bg": "var(--psi-fill-tint-danger)",
      "danger-subtle-fg": "var(--psi-fg-danger-on-tint)",
      "danger-subtle-glyph": "var(--psi-fg-danger-on-tint)",
      // D196: the two sizes, and the default one
      "24-height": "24px",
      "24-padding-block": "var(--psi-space-4)",
      "24-padding-inline": "var(--psi-space-8)",
      "24-glyph-size": "12px",
      "20-height": "20px",
      "20-padding-block": "var(--psi-space-2)",
      "20-padding-inline": "var(--psi-space-6)",
      "20-glyph-size": "10px",
      "default-height": "var(--psi-status-tag-24-height)",
      "default-padding-block": "var(--psi-status-tag-24-padding-block)",
      "default-padding-inline": "var(--psi-status-tag-24-padding-inline)",
      "default-glyph-size": "var(--psi-status-tag-24-glyph-size)",
    });
  });

  it("passes the scope gate", () => {
    expect(checkScopes(componentVars, lightTheme).filter((v) => v.component === "status-tag" || v.component === "tag")).toEqual([]);
  });

  it("gives a subtle Tag the same inks, and the accent one of its own (D197)", () => {
    for (const s of ["accent", "success", "warning", "danger"]) {
      expect(tagVars[`${s}-subtle-fg`]).toBe(`var(--psi-fg-${s}-on-tint)`);
      expect(tagVars[`${s}-subtle-bg`]).toBe(`var(--psi-fill-tint-${s})`);
    }
    expect(tagVars["neutral-subtle-bg"]).toBe("var(--psi-fill-tint-neutral)");
  });
});

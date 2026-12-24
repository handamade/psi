import { describe, it, expect } from "vitest";
import { descriptionListVars } from "../src/components/description-list.js";
import { emitComponentVarsCSS } from "../scripts/emit-components.js";
import { wcagAAPairs, componentLabelPairs } from "../src/contrast-matrix.js";

describe("description-list tokens", () => {
  it("declares the D70 tokens bound to gated semantics", () => {
    expect(descriptionListVars).toEqual({
      "term-fg": "var(--psi-fg-secondary)",
      "value-fg": "var(--psi-fg-primary)",
      "term-max-width": "50%",
      "focus-ring": "var(--psi-border-focus)",
    });
  });

  it("is pure indirection — every colour is a var() reference", () => {
    for (const [key, value] of Object.entries(descriptionListVars)) {
      // D160: the term column's cap is a length of its own, a share of the list.
      if (key === "term-max-width") continue;
      expect(value, `${key} must bind a token, not a literal`).toMatch(/^var\(--psi-[a-z0-9-]+\)$/);
    }
  });

  it("invents no token family", () => {
    // D64's lesson: the Toast spec drafted --psi-shadow-overlay, which has
    // never existed. A key naming a family the semantic layer does not ship
    // resolves to nothing at runtime and fails silently.
    for (const key of Object.keys(descriptionListVars)) {
      expect(key, `${key} must not reference a shadow family`).not.toContain("shadow");
    }
  });

  it("emits --psi-description-list-* custom properties", () => {
    const css = emitComponentVarsCSS("description-list", descriptionListVars);
    expect(css).toContain("--psi-description-list-term-fg: var(--psi-fg-secondary)");
    expect(css).toContain("--psi-description-list-value-fg: var(--psi-fg-primary)");
  });

  it("adds no contrast pairs — both colours are already gated", () => {
    // fgPrimary and fgSecondary on bgPrimary/bgSecondary are in wcagAAPairs
    // already; a key/value list introduces no new foreground. Counts pinned so
    // a later edit that quietly adds an ungated colour shows up in the diff.
    expect(wcagAAPairs).toHaveLength(58); // 28 + the three D86 tint pairs + the D119 link pair + D173's twelve status labels + D197's fourteen: the accent label and secondary text on tints
    expect(componentLabelPairs).toHaveLength(5);
  });
});

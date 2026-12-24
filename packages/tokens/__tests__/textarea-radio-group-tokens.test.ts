import { describe, it, expect } from "vitest";
import { textareaVars } from "../src/components/textarea.js";
import { radioGroupVars } from "../src/components/radio-group.js";
import { compactVars } from "../src/components/density.js";
import { componentVars } from "../src/components/registry.js";

describe("textarea and radio-group tokens (D104)", () => {
  it("textarea aliases the input's semantics and the value ramp", () => {
    expect(textareaVars).toMatchObject({
      bg: "var(--psi-bg-primary)",
      fg: "var(--psi-fg-primary)",
      placeholder: "var(--psi-fg-secondary)",
      border: "var(--psi-border-control)",
      "border-hover": "var(--psi-border-control-hover)",
      "border-error": "var(--psi-fg-danger)",
      "focus-ring": "var(--psi-border-focus)",
      radius: "var(--psi-control-radius)",
      "padding-block": "var(--psi-space-6)",
      "padding-inline": "var(--psi-control-value-32-padding-inline)",
      font: "var(--psi-control-value-32-font)",
      "counter-fg": "var(--psi-fg-secondary)",
      "counter-over-fg": "var(--psi-fg-danger)",
    });
  });

  it("a textarea with no size is the 32 row, and the 24 row in compact density (D199)", () => {
    const compact = compactVars(componentVars);
    for (const key of ["font", "padding-inline", "padding-block"]) {
      expect(textareaVars[key]).toBe(textareaVars[`32-${key}`]);
      expect(compact[`--psi-textarea-${key}`].compact).toBe(textareaVars[`24-${key}`]);
    }
  });

  it("radio-group reuses the checkbox's gated checked pair", () => {
    expect(radioGroupVars["circle-bg-checked"]).toBe("var(--psi-fill-accent)");
    expect(radioGroupVars["dot-fg"]).toBe("var(--psi-fg-on-accent)");
  });

  it("both are registered", () => {
    expect(componentVars.textarea).toBe(textareaVars);
    expect(componentVars["radio-group"]).toBe(radioGroupVars);
  });
});

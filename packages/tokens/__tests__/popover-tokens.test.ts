import { describe, expect, it } from "vitest";
import { popoverVars } from "../src/components/popover.js";
import { compactVars } from "../src/components/density.js";
import { componentVars } from "../src/components/registry.js";

describe("popover tokens (D198)", () => {
  it.each(["bg", "fg", "border", "radius", "shadow"])("aliases the shared popup surface for %s", (key) => {
    expect(popoverVars[key]).toBe(`var(--psi-popup-${key})`);
  });

  it("holds its own padding, text and limits: its content is a form, not rows", () => {
    expect(popoverVars.padding).toBe("var(--psi-space-16)");
    expect(popoverVars.font).toBe("var(--psi-text-14-20-regular)");
    expect(popoverVars["max-width"]).toBe("400px");
    expect(popoverVars["max-height"]).toBe("480px");
    expect(popoverVars["focus-ring"]).toBe("var(--psi-border-focus)");
  });

  it("is registered, and tightens in compact density", () => {
    expect(componentVars.popover).toBe(popoverVars);
    const compact = compactVars(componentVars);
    expect(compact["--psi-popover-padding"]).toEqual({ default: "var(--psi-space-16)", compact: "var(--psi-space-12)" });
    expect(compact["--psi-popover-font"]).toEqual({
      default: "var(--psi-text-14-20-regular)",
      compact: "var(--psi-text-12-16-regular)",
    });
  });
});

import { describe, expect, it } from "vitest";
import { breadcrumbVars } from "../src/components/breadcrumb.js";
import { compactVars } from "../src/components/density.js";
import { componentVars } from "../src/components/registry.js";

describe("breadcrumb tokens (D204)", () => {
  it("draws the current page louder than the levels above it", () => {
    expect(breadcrumbVars.fg).toBe("var(--psi-fg-secondary)");
    expect(breadcrumbVars["fg-current"]).toBe("var(--psi-fg-primary)");
    expect(breadcrumbVars["focus-ring"]).toBe("var(--psi-border-focus)");
  });

  it("is registered, and tightens in compact density", () => {
    expect(componentVars.breadcrumb).toBe(breadcrumbVars);
    const compact = compactVars(componentVars);
    expect(compact["--psi-breadcrumb-font"]).toEqual({
      default: "var(--psi-text-14-20-regular)",
      compact: "var(--psi-text-12-16-regular)",
    });
    expect(compact["--psi-breadcrumb-gap"]?.default).toBe("var(--psi-space-4)");
    expect(compact["--psi-breadcrumb-gap"]?.compact).not.toBe("var(--psi-space-4)");
  });
});

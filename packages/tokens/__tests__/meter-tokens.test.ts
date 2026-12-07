import { describe, it, expect } from "vitest";
import { wcagContrast } from "culori";
import { componentVars } from "../src/components/registry.js";
import { checkOverrideScopes } from "../src/scope-gate.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { compositeHex } from "../src/contrast-matrix.js";

const themes = [
  ["light", resolve(lightTheme, defaultPalette, defaultSlots)],
  ["dark", resolve(darkTheme, defaultPalette, defaultSlots)],
  ...Object.entries(customerThemes).map(
    ([name, c]) => [name, resolve(assembleCustomerTheme(c), c.palette, c.slots)] as const,
  ),
] as const;

type Resolved = (typeof themes)[number][1];
const CANVASES = ["bgPrimary", "bgSecondary"] as const;
const FILLS = ["fgSecondary", "fgAccent", "fgSuccess", "fgWarning", "fgDanger"] as const;

/** A token painted over `base`, composited when it is translucent. */
const over = (r: Resolved, token: string, base: string) => {
  const t = r[token as keyof Resolved] as { hex: string; oklch: { alpha?: number } };
  return compositeHex(t.hex, t.oklch.alpha ?? 1, base);
};

describe("meter tokens (D165)", () => {
  it("declares the meter tokens with their defaults", () => {
    expect(componentVars.meter).toEqual({
      "label-fg": "var(--psi-fg-primary)",
      "value-fg": "var(--psi-fg-secondary)",
      "track-bg": "var(--psi-fill-neutral4)",
      "track-border": "var(--psi-border-control)",
      "ok-fg": "var(--psi-fg-secondary)",
      "near-fg": "var(--psi-fg-warning)",
      "over-fg": "var(--psi-fg-danger)",
      "filling-fg": "var(--psi-fg-accent)",
      "reached-fg": "var(--psi-fg-success)",
      height: "8px",
      radius: "var(--psi-radius-full)",
    });
  });

  it("the shipped defaults pass the scope gate", () => {
    const overrides = Object.fromEntries(
      Object.entries(componentVars.meter).map(([k, v]) => [`meter-${k}`, v]),
    );
    expect(checkOverrideScopes(overrides, componentVars, lightTheme)).toEqual([]);
  });

  it("the scope gate refuses a surface token on a fill", () => {
    const violations = checkOverrideScopes({ "meter-near-fg": "var(--psi-fill-warning)" }, componentVars, lightTheme);
    expect(violations).toHaveLength(1);
    expect(violations[0].token).toBe("fillWarning");
  });

  // WCAG 1.4.11: the fill and the track's outline are what show the amount.
  describe.each(themes)("in %s", (_name, r) => {
    it.each(CANVASES)("on %s, the outline shows the track at 3:1 or better", (canvas) => {
      const base = r[canvas].hex;
      const track = over(r, "fillNeutral4", base);
      expect(wcagContrast(over(r, "borderControl", track), base)).toBeGreaterThanOrEqual(3);
    });

    it.each(CANVASES)("on %s, every fill clears 3:1 against the track and the canvas", (canvas) => {
      const base = r[canvas].hex;
      const track = over(r, "fillNeutral4", base);
      for (const fill of FILLS) {
        const painted = over(r, fill, track);
        expect(wcagContrast(painted, track), `${fill} on the track`).toBeGreaterThanOrEqual(3);
        expect(wcagContrast(painted, base), `${fill} on ${canvas}`).toBeGreaterThanOrEqual(3);
      }
    });
  });
});

describe("tabs bar token (D165)", () => {
  it("spaces the bar's items by space-12", () => {
    expect(componentVars.tabs["bar-gap"]).toBe("var(--psi-space-12)");
  });
});

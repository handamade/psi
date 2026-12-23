import { describe, it, expect } from "vitest";
import { switchVars } from "../src/components/switch.js";
import { resolve } from "../src/dsl/resolver.js";
import { ref, token } from "../src/dsl/builders.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { acmePalette, acmeSlots } from "../src/themes/customers/acme.js";
import { customerThemes, assembleCustomerTheme } from "../src/themes/customers/index.js";
import * as matrix from "../src/contrast-matrix.js";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import type { ContrastPair } from "../src/contrast-matrix.js";
import { checkComponentText, componentTextPairs } from "../src/component-text.js";
import { componentVars } from "../src/components/registry.js";

/** D122 — an unchecked Switch is identified by its track alone and its state
 * by where the white thumb sits on it, so WCAG 1.4.11 asks 3:1 for the track
 * against its surface and for the thumb against the track, at rest and on
 * hover. fillNeutral4 measured 1.10-1.27. */

const nonTextPairs = (): ContrastPair[] =>
  ((matrix as Record<string, unknown>).nonTextPairs as ContrastPair[] | undefined) ?? [];

const SWITCH_PAIRS: ContrastPair[] = [
  { fg: "fillControl", bg: "bgPrimary", minRatio: 3 },
  { fg: "fillControl", bg: "bgSecondary", minRatio: 3 },
  { fg: "fillControlHover", bg: "bgPrimary", minRatio: 3 },
  { fg: "fillControlHover", bg: "bgSecondary", minRatio: 3 },
  { fg: "fillStaticWhite", bg: "fillControl", minRatio: 3 },
  { fg: "fillStaticWhite", bg: "fillControlHover", minRatio: 3 },
];

const ember = customerThemes.ember!;

describe("fillControl and fillControlHover (D122)", () => {
  it("fillControl is a ref to borderControl and fillControlHover is fgPrimary at 0.75 / 0.55, both surfaces", () => {
    expect(lightTheme.fillControl).toEqual({ from: ref.borderControl, scopes: ["surface"] });
    expect(darkTheme.fillControl).toEqual({ from: ref.borderControl, scopes: ["surface"] });
    expect(lightTheme.fillControlHover).toEqual({ from: ref.fgPrimary, alpha: 0.75, scopes: ["surface"] });
    expect(darkTheme.fillControlHover).toEqual({ from: ref.fgPrimary, alpha: 0.55, scopes: ["surface"] });
  });

  it("nonTextPairs gates the track on both surfaces and the thumb on the track", () => {
    expect(nonTextPairs()).toEqual(expect.arrayContaining(SWITCH_PAIRS));
  });

  for (const [name, theme, palette, slots] of [
    ["light", lightTheme, defaultPalette, defaultSlots],
    ["dark", darkTheme, defaultPalette, defaultSlots],
    ["acme", lightTheme, acmePalette, acmeSlots],
    ["ember", assembleCustomerTheme(ember), ember.palette, ember.slots],
  ] as const) {
    it(`${name}: clears all six pairs, and hover is further from the surface than rest`, () => {
      const resolved = resolve(theme, palette, slots);
      expect(resolved.fillControl, "fillControl resolves").toBeDefined();
      for (const r of matrix.checkContrast(resolved, SWITCH_PAIRS)) {
        expect(r.ratio, `${r.fg} on ${r.bg}`).toBeGreaterThanOrEqual(3);
      }
      for (const bg of ["bgPrimary", "bgSecondary"]) {
        const [rest, hover] = matrix.checkContrast(resolved, [
          { fg: "fillControl", bg, minRatio: 3 },
          { fg: "fillControlHover", bg, minRatio: 3 },
        ]);
        expect(hover!.ratio, `hover over rest on ${bg}`).toBeGreaterThan(rest!.ratio + 1.5);
      }
    });
  }

  it("the theme gate (Psi's build and buildThemeCss) refuses a fillControl under 3:1, naming the pairs", () => {
    const weak = { ...lightTheme, fillControl: token({ from: ref.fgPrimary, alpha: 0.15, scopes: ["surface"] }) };
    let caught: unknown;
    try {
      gateTheme("weak", weak, defaultPalette, defaultSlots);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ThemeGateError);
    const failing = (caught as ThemeGateError).contrastFailures.map((f) => `${f.fg}/${f.bg}`);
    // Measured: 1.32 / 1.32 track, 1.52 thumb.
    expect(failing).toEqual(["fillControl/bgPrimary", "fillControl/bgSecondary", "fillStaticWhite/fillControl"]);
  });
});

describe("the Switch binds the control fill (D122)", () => {
  it("rests on fill-control and hovers on fill-control-hover", () => {
    expect(switchVars["track-bg"]).toBe("var(--psi-fill-control)");
    expect(switchVars["track-bg-hover"]).toBe("var(--psi-fill-control-hover)");
    // Unchanged by D122: the checked track, the resting thumb, the focus ring.
    expect(switchVars["track-bg-checked"]).toBe("var(--psi-fill-accent)");
    expect(switchVars["thumb-bg"]).toBe("var(--psi-fill-static-white)");
    expect(switchVars["focus-ring"]).toBe("var(--psi-border-focus)");
  });
});

/** D191 — the checked Switch: its track on both surfaces, and the thumb on it.
 * Ember's white thumb measured 2.62. */
const CHECKED_TRACK: ContrastPair[] = [
  { fg: "fillAccent", bg: "bgPrimary", minRatio: 3 },
  { fg: "fillAccent", bg: "bgSecondary", minRatio: 3 },
];

describe("the checked Switch (D191)", () => {
  it("paints its thumb in the on-accent colour, and its error ring in the field error colour", () => {
    expect(switchVars["thumb-fg-checked"]).toBe("var(--psi-fg-on-accent)");
    expect(switchVars["track-border-error"]).toBe("var(--psi-fg-danger)");
  });

  it("holds the track at 3:1 on both surfaces, and the thumb at 3:1 on the track: it is a mark, not text", () => {
    expect(nonTextPairs()).toEqual(expect.arrayContaining(CHECKED_TRACK));
    expect(componentTextPairs(componentVars)).toContainEqual({
      token: "switch-thumb-fg-checked",
      surface: "switch-track-bg-checked",
      minRatio: 3,
    });
  });

  it("the gate refuses an accent the page hides, naming both pairs", () => {
    // A yellow accent with dark ink on it: the label passes, the track does not.
    const palette = { ...defaultPalette, pale: { l: 0.9, c: 0.15, h: 100 } };
    const slots = { ...defaultSlots, accent: "pale" };
    const theme = { ...lightTheme, fgOnAccent: token({ from: ref.fgStaticBlack, scopes: ["text"] }) };
    let caught: unknown;
    try {
      gateTheme("pale", theme, palette, slots, {}, { chartDeltaE: "warn" });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(ThemeGateError);
    const failing = (caught as ThemeGateError).contrastFailures.map((f) => `${f.fg}/${f.bg}`);
    expect(failing).toEqual(["fillAccent/bgPrimary", "fillAccent/bgSecondary"]);
  });

  it("the gate refuses a theme that puts a white thumb back on a light accent", () => {
    const go = () =>
      gateTheme("ember", assembleCustomerTheme(ember), ember.palette, ember.slots, {
        "switch-thumb-fg-checked": "var(--psi-fill-static-white)",
      });
    expect(go).toThrow(/switch-thumb-fg-checked/);
  });

  it("the gate accepts a white thumb at 3:1, under the 4.5 a label needs", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    // White on this green is 3.06.
    const green = { ...resolved, fillAccent: { ...resolved.fillAccent!, hex: "#34a853" } };
    const { failures } = checkComponentText(green, componentVars, { "switch-thumb-fg-checked": "#ffffff" });
    expect(failures.map((f) => f.fg)).toContain("--psi-button-accent-fg");
    expect(failures.map((f) => f.fg)).not.toContain("--psi-switch-thumb-fg-checked");
  });
});

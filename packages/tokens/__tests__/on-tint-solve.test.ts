import { describe, expect, it } from "vitest";
import { checkContrast, wcagAAPairs } from "../src/contrast-matrix.js";
import { cap, set, slot, token } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { gamutWarnings } from "../src/gamut.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { mergeCustomerTheme, type CustomerTheme } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

/** D173 — a custom theme can put its Panel anywhere the older pairs allow, and
 * a fixed lightness failed themes that built before. mergeCustomerTheme moves
 * each status ink as far as that theme's own surfaces ask, as it solves chart
 * series, and no further. */
const NAMES = ["fgSuccessOnTint", "fgWarningOnTint", "fgDangerOnTint"] as const;
const failures = (c: CustomerTheme) =>
  checkContrast(resolve(mergeCustomerTheme(c), c.palette, c.slots), wcagAAPairs.filter((p) => p.fg.endsWith("OnTint")))
    .filter((r) => !r.pass);
const light = (panel: number, accentHue = 260): CustomerTheme => ({
  palette: { ...defaultPalette, page: { l: 1, c: 0, h: 0 }, brand: { l: 0.55, c: 0.2, h: accentHue } },
  slots: { ...defaultSlots, canvas: "page", accent: "brand" },
  overrides: { bgSecondary: token({ from: slot.canvas, l: set(panel) }) },
});

describe("on-tint inks of a custom theme (D173)", () => {
  it("leaves a theme that already clears 4.5 on the base formula", () => {
    const merged = mergeCustomerTheme({ palette: defaultPalette, slots: defaultSlots });
    for (const n of NAMES) expect(merged[n]).toEqual(lightTheme[n]);
    const dark = mergeCustomerTheme({ palette: defaultPalette, slots: defaultSlots, base: "dark" });
    for (const n of NAMES) expect(dark[n]).toEqual(darkTheme[n]);
  });

  it("darkens only the ink that fails, by the least step that passes", () => {
    const theme = light(0.96);
    const merged = mergeCustomerTheme(theme);
    expect(failures(theme)).toEqual([]);
    const l = (n: string) => (merged[n]!.l as { value: number }).value;
    expect(l("fgSuccessOnTint")).toBeLessThan(0.45);
    expect(l("fgDangerOnTint")).toBe(0.45);
    const oneLess = { ...theme, overrides: { ...theme.overrides, fgSuccessOnTint: { ...merged.fgSuccessOnTint!, l: set(l("fgSuccessOnTint") + 0.01) } } };
    expect(failures(oneLess).map((f) => f.fg)).toContain("fgSuccessOnTint");
  });

  it("solves every Panel the older pairs accept, for any accent, with no gamut warning", () => {
    for (const panel of [0.91, 0.93, 0.95, 0.98, 1]) {
      for (let hue = 0; hue < 360; hue += 30) {
        const theme = light(panel, hue);
        expect(failures(theme), `panel ${panel}, accent hue ${hue}`).toEqual([]);
        const merged = mergeCustomerTheme(theme);
        const warnings = gamutWarnings(resolve(merged, theme.palette, theme.slots), merged, theme.palette, theme.slots);
        expect(warnings.filter((w) => w.includes("OnTint"))).toEqual([]);
      }
    }
  });

  it("lightens the ink of a dark theme with a light Panel", () => {
    const theme: CustomerTheme = {
      palette: defaultPalette, slots: defaultSlots, base: "dark",
      overrides: { bgSecondary: token({ from: slot.ink, l: set(0.27), c: set(0.015) }) },
    };
    const merged = mergeCustomerTheme(theme);
    expect(failures(theme)).toEqual([]);
    expect((merged.fgDangerOnTint!.l as { value: number }).value).toBeGreaterThan(0.75);
  });

  it("ships the ink it measured: rounding the chroma after the check broke this theme", () => {
    const theme: CustomerTheme = {
      base: "dark",
      palette: {
        ...defaultPalette,
        page: { l: 0.0062, c: 0.0232, h: 323.03 },
        ink: { l: 0.9689, c: 0.0216, h: 282.89 },
        brand: { l: 0.5069, c: 0.2103, h: 43.05 },
        ok: { l: 0.52, c: 0.184661, h: 144.4209 },
      },
      slots: { ...defaultSlots, canvas: "page", ink: "ink", accent: "brand", success: "ok" },
      overrides: { bgSecondary: token({ from: slot.canvas, l: set(0.314854) }) },
    };
    expect(failures(theme)).toEqual([]);
  });

  it("follows a theme's own status colour: as it is when it passes, else its hue where it does", () => {
    const own = (l: number): CustomerTheme => ({
      palette: { ...defaultPalette, plum: { l: 0.5, c: 0.15, h: 340 } },
      slots: { ...defaultSlots, plum: "plum" } as CustomerTheme["slots"],
      overrides: { fgDanger: token({ from: { type: "slot", name: "plum" }, l: set(l) }) },
    });
    const ink = (c: CustomerTheme) => resolve(mergeCustomerTheme(c), c.palette, c.slots);
    const passing = ink(own(0.35));
    expect(passing.fgDangerOnTint!.hex).toBe(passing.fgDanger!.hex);
    const failing = ink(own(0.5));
    expect(failures(own(0.5))).toEqual([]);
    expect(failing.fgDangerOnTint!.hex).not.toBe(failing.fgDanger!.hex);
    expect(failing.fgDangerOnTint!.oklch.h).toBeCloseTo(340, 0);
    expect(mergeCustomerTheme(own(0.35)).fgDangerOnTint!.scopes).toEqual(lightTheme.fgDangerOnTint!.scopes);
    // The other two inks are not touched.
    expect(mergeCustomerTheme(own(0.35)).fgSuccessOnTint).toEqual(lightTheme.fgSuccessOnTint);
  });

  it("never moves an ink the theme sets itself: the gate judges that one", () => {
    const own = token({ from: slot.success, l: set(0.48), c: cap(0.1) });
    const theme = light(0.96);
    const merged = mergeCustomerTheme({ ...theme, overrides: { ...theme.overrides, fgSuccessOnTint: own } });
    expect(merged.fgSuccessOnTint).toMatchObject(own);
  });
});

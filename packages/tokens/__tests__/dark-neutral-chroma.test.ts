import { describe, expect, it } from "vitest";
import { scale, set, slot, token } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { opToCSS } from "../src/emit/css.js";
import { gamutWarnings } from "../src/gamut.js";
import { gateTheme } from "../src/theme/gate.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { darkTheme } from "../src/themes/dark.js";
import { assembleCustomerTheme } from "../src/themes/customers/index.js";

/** D185 — the dark formula's neutral surfaces took a fixed chroma, so on a
 * tinted ink they turned grey. Each is now a multiple of the ink anchor's. */

/** Psi's dark neutrals before D185: the ink anchor is c 0.02, so the multiples must give these back. */
const BEFORE = {
  bgPrimary: [0.01, "#080c0f"],
  bgSecondary: [0.015, "#11171d"],
  fillNeutral1: [0.012, undefined],
  fillNeutral2: [0.015, "#11171d"],
  fillNeutral3: [0.018, undefined],
  fillNeutral4: [0.02, undefined],
  fillNeutral5: [0.022, undefined],
  fillNeutral6: [0.025, undefined],
} as const;
const NEUTRALS = Object.keys(BEFORE) as (keyof typeof BEFORE)[];

const withInk = (c: number, h = 250) => ({ ...defaultPalette, obsidian: { ...defaultPalette.obsidian, c, h } });

describe("the scale channel op", () => {
  it("multiplies the source channel", () => {
    const r = resolve({ a: token({ from: slot.ink, l: set(0.2), c: scale(0.75) }) }, defaultPalette, defaultSlots);
    expect(r.a.oklch.c).toBe(0.015);
    expect(r.a.formula).toBe("slot(ink) → L set(0.2), C scale(0.75)");
  });

  it("emits a live calc() on the channel", () => {
    expect(opToCSS("c", scale(0.5))).toBe("calc(c * 0.5)");
  });

  it("is replayed by the gamut check, which must not read it as a cap", () => {
    const theme = { a: token({ from: slot.ink, l: set(0.3), c: scale(2) }) };
    const palette = withInk(0.03);
    expect(gamutWarnings(resolve(theme, palette, defaultSlots), theme, palette, defaultSlots)).toEqual([]);
  });
});

describe("the dark formula's neutral surfaces follow the ink", () => {
  it.each(NEUTRALS)("%s is a multiple of the ink anchor's chroma, and unchanged in Psi's own dark theme", (name) => {
    expect(darkTheme[name].from).toEqual(slot.ink);
    expect(darkTheme[name].c?.op).toBe("scale");
    const r = resolve(darkTheme, defaultPalette, defaultSlots)[name];
    const [chroma, hex] = BEFORE[name];
    expect(r.oklch.c).toBe(chroma);
    if (hex) expect(r.hex).toBe(hex);
  });

  it("keeps a tinted ink's tint: twice the ink's chroma is twice each surface's", () => {
    const base = resolve(darkTheme, defaultPalette, defaultSlots);
    const tinted = resolve(darkTheme, withInk(0.04), defaultSlots);
    for (const name of NEUTRALS) expect(tinted[name].oklch.c).toBeCloseTo(base[name].oklch.c * 2, 6);
  });

  it("a grey ink gives grey surfaces", () => {
    const grey = resolve(darkTheme, withInk(0), defaultSlots);
    for (const name of NEUTRALS) expect(grey[name].oklch.c).toBe(0);
  });

  it.each([0, 0.02, 0.0355, 0.06].flatMap((c) => [30, 150, 250, 320].map((h) => [c, h] as const)))(
    "an ink at chroma %s and hue %s passes every gate",
    (c, h) => {
      const palette = withInk(c, h);
      const theme = assembleCustomerTheme({ palette, slots: defaultSlots, base: "dark" });
      expect(() => gateTheme("tinted", theme, palette, defaultSlots, {}, { chartDeltaE: "warn" })).not.toThrow();
    },
  );
});

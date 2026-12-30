import { contrastOf, contrastReport, isBrandVector, parseColor } from "@handamade/psi-tokens/generate";
import { buildThemeCss } from "@handamade/psi-tokens/theme";
import { differenceCiede2000, displayable, formatHex, inGamut, interpolate, parse, wcagContrast } from "culori";
import { describe, expect, it } from "vitest";

import { COMBINATIONS, brandOfCombination, slugOf } from "../color/combinations";
import { cssOfPair, derived, viewOf } from "../color/derived";
import { HUES, STEPS, brandOf, inkOn, shownRatio } from "../color/map";
import { WORDS, colorMapMd, maps } from "../color/page";
import { resolved } from "../lib/tokens";

/** One color at a strength over another, as a browser draws it. */
const interpolateHex = (under: string, over: string, alpha: number) => formatHex(interpolate([under, over], "rgb")(alpha))!;

/** D236: contrast is computed, so it is tested and not looked at. */

const MODES = ["light", "dark"] as const;

describe.each(MODES)("the map on the %s page", (mode) => {
  const { ground, rows } = maps[mode];
  const all = rows.flat();

  it("is measured against Psi's own page", () => expect(ground).toBe(resolved(mode).tokens.bgPrimary.hex));

  it("has a row for every hue and a column for every step", () => {
    expect(rows.map((r) => r.length)).toEqual(HUES.map(() => STEPS.length));
    expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
  });

  it.each(STEPS.map((s, i) => [s.ratio, i] as const))("reads the same down the column of %s", (step, column) => {
    for (const row of rows) {
      const s = row[column];
      const measured = contrastOf(s.hex, ground);
      expect(measured, s.id).toBeGreaterThanOrEqual(step);
      expect(measured, s.id).toBeLessThan(step * 1.02);
      expect(s.ratio, s.id).toBe(shownRatio(measured));
    }
  });

  it("gives oklch values that say the color of the hex", () => {
    for (const s of all) expect(contrastOf(s.oklch, s.hex), s.id).toBeLessThan(1.01);
  });

  it("gives wide-gamut values that Display P3 has, sRGB has not, and that clear the step", () => {
    const wide = all.filter((s) => s.wide);
    expect(wide.length).toBeGreaterThan(all.length / 2);
    for (const s of wide) {
      const color = parse(s.wide!)!;
      expect(inGamut("p3")(color), `${s.id} ${s.wide}`).toBe(true);
      expect(displayable(color), s.id).toBe(false);
      expect(wcagContrast(color, ground), s.id).toBeGreaterThanOrEqual(s.step);
    }
  });

  it("prints a value on every swatch that can be read", () => {
    for (const s of all) expect(contrastOf(inkOn(s.step, mode), s.hex), s.id).toBeGreaterThanOrEqual(4.5);
  });

  it("makes a brand of every swatch: readable, and its color kept or only moved in lightness", () => {
    for (const s of all) {
      const brand = brandOf(s, mode, 8);
      expect(isBrandVector(brand), s.id).toBe(true);
      const pair = derived(brand);
      for (const m of MODES) {
        expect(contrastReport(pair[m]).filter((r) => !r.pass), `${s.id} ${m}`).toEqual([]);
        const { palette, slots } = pair[m].customerTheme;
        const { c, h } = palette[slots.accent];
        expect({ c, h }, s.id).toEqual({ c: brand.anchors!.accent!.c, h: brand.anchors!.accent!.h });
      }
      // The columns that say they are for text and controls keep their color where they are chosen.
      if (s.step >= 4.5 && (mode === "light" || s.step >= 7)) expect(pair[mode].resolved.fillAccent.hex, s.id).toBe(s.hex);
    }
  }, 60_000);
});

it("a ratio is never shown as a limit it misses", () => {
  expect(shownRatio(4.4999)).toBe(4.49);
  expect(shownRatio(4.5)).toBe(4.5);
});

describe("the combinations", () => {
  it("have names that make a theme's name, each its own", () => {
    const slugs = COMBINATIONS.map((c) => slugOf(c.name));
    expect(new Set(slugs).size).toBe(COMBINATIONS.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it.each(COMBINATIONS.map((c) => [c.name, c] as const))("%s reads as it is, and as a theme in light and dark", (_, c) => {
    // Its name stands in its ink on its paper.
    expect(contrastOf(c.ink, c.paper)).toBeGreaterThanOrEqual(4.5);
    const brand = brandOfCombination(c);
    expect(isBrandVector(brand)).toBe(true);
    const pair = derived(brand);
    for (const m of MODES) expect(contrastReport(pair[m]).filter((r) => !r.pass), m).toEqual([]);
    const view = viewOf(c, pair);
    expect(Math.min(view.lowest.light, view.lowest.dark)).toBeGreaterThanOrEqual(4.5);
    // The accent is the combination's own in one mode at least, or a near neighbour of it.
    const moved = MODES.map((m) => Math.abs(parseColor(pair[m].resolved.fillAccent.hex)!.l - parseColor(c.accent)!.l));
    expect(Math.min(...moved)).toBeLessThan(0.04);
  });

  const drawn = (mode: (typeof MODES)[number], c: (typeof COMBINATIONS)[number], token: string) => {
    const { bgPrimary, [token]: over } = derived(brandOfCombination(c))[mode].resolved;
    return parseColor(interpolateHex(bgPrimary.hex, over.hex, over.oklch.alpha ?? 1))!;
  };

  it.each(MODES)("have a subtle fill that is a tint of the accent and no grey, in %s", (mode) => {
    for (const c of COMBINATIONS) {
      const seen = drawn(mode, c, "fillTintAccent");
      // Night ferry's had 0.002 in light, and Wet slate's 0.001.
      expect(seen.c, c.name).toBeGreaterThanOrEqual(0.035);
      expect(Math.abs(((seen.h! - parseColor(c.accent)!.h! + 540) % 360) - 180), c.name).toBeLessThan(25);
    }
  });

  it("can be told apart by their dark pages alone", () => {
    const apart = differenceCiede2000();
    const pages = COMBINATIONS.map((c) => [c.name, derived(brandOfCombination(c)).dark.resolved.bgPrimary.hex] as const);
    // Lemon kiosk's and Night ferry's were 0.61 apart.
    pages.forEach(([name, page], i) => pages.slice(0, i).forEach(([other, its]) =>
      expect(apart(page, its), `${name} and ${other}`).toBeGreaterThanOrEqual(5)));
  });

  it("go into one stylesheet with two themes, which the build accepts", () => {
    for (const c of COMBINATIONS) {
      const css = cssOfPair(derived(brandOfCombination(c)), buildThemeCss);
      for (const name of [slugOf(c.name), `${slugOf(c.name)}-dark`]) expect(css).toContain(`[data-psi-theme="${name}"]`);
    }
  });
});

describe("the markdown twin", () => {
  const md = colorMapMd();
  it("has every value of both maps, every combination, and the page's words", () => {
    for (const s of MODES.flatMap((m) => maps[m].rows.flat())) expect(md).toContain(s.hex);
    for (const c of COMBINATIONS) expect(md).toContain(`| ${c.name} | \`${c.paper}\` | \`${c.ink}\` | \`${c.accent}\` |`);
    for (const words of Object.values(WORDS)) expect(md).toContain(words);
  });
});

import { describe, expect, it } from "vitest";
import { wcagContrast } from "culori";
import { resolve } from "../src/dsl/resolver.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { checkContrast, wcagAAPairs, componentLabelPairs, compositeHex } from "../src/contrast-matrix.js";
import { acmePalette, acmeSlots } from "../src/themes/customers/acme.js";
import type { ContrastResult } from "../src/contrast-matrix.js";

function formatFailures(results: ContrastResult[]): string {
  const failures = results.filter((r) => !r.pass);
  if (failures.length === 0) return "";
  const lines = failures.map(
    (f) =>
      `  ${f.fg} on ${f.bg}: ${f.ratio} (need ${f.minRatio})`,
  );
  return `${failures.length} contrast failures:\n${lines.join("\n")}`;
}

describe("contrast matrix", () => {
  describe("compositeHex", () => {
    it("composites in sRGB: 50% black on white = #808080", () => {
      expect(compositeHex("#000000", 0.5, "#ffffff")).toBe("#808080");
    });

    it("alpha 0: returns background color", () => {
      expect(compositeHex("#000000", 0, "#ffffff")).toBe("#ffffff");
    });

    it("alpha 1: returns foreground color", () => {
      expect(compositeHex("#123456", 1, "#ffffff")).toBe("#123456");
    });

    it("unparseable foreground color throws with input named", () => {
      expect(() => compositeHex("nope", 0.5, "#ffffff")).toThrow(/nope/);
    });

    it("unparseable background color throws with input named", () => {
      expect(() => compositeHex("#123456", 0.5, "nope")).toThrow(/nope/);
    });
  });

  describe("light theme", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const results = checkContrast(resolved, wcagAAPairs);

    it("passes all WCAG AA contrast pairs", () => {
      const failures = results.filter((r) => !r.pass);
      expect(failures, formatFailures(results)).toHaveLength(0);
    });

    it("returns correct number of results", () => {
      expect(results).toHaveLength(wcagAAPairs.length);
    });

    it("each result has ratio and pass fields", () => {
      for (const result of results) {
        expect(result.ratio).toBeGreaterThan(0);
        expect(typeof result.pass).toBe("boolean");
      }
    });
  });

  describe("dark theme", () => {
    const resolved = resolve(darkTheme, defaultPalette, defaultSlots);
    const results = checkContrast(resolved, wcagAAPairs);

    it("passes all WCAG AA contrast pairs", () => {
      const failures = results.filter((r) => !r.pass);
      expect(failures, formatFailures(results)).toHaveLength(0);
    });

    it("returns correct number of results", () => {
      expect(results).toHaveLength(wcagAAPairs.length);
    });
  });

  it("composites a translucent text onto the tint as drawn, not onto the tint's raw colour (D175)", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    const { bgPrimary, fillTintDanger, fgSecondary } = resolved;
    const drawnTint = compositeHex(fillTintDanger.hex, fillTintDanger.oklch.alpha!, bgPrimary.hex);
    const drawnText = compositeHex(fgSecondary.hex, fgSecondary.oklch.alpha!, drawnTint);
    const [r] = checkContrast(resolved, [{ fg: "fgSecondary", bg: "fillTintDanger", minRatio: 4.5 }]);
    expect(r.ratio).toBe(Math.round(wcagContrast(drawnText, drawnTint) * 100) / 100);
    expect(r.ratio).toBeLessThan(5); // the raw blend reported over 9
  });

  it("throws on unknown token name", () => {
    const resolved = resolve(lightTheme, defaultPalette, defaultSlots);
    expect(() =>
      checkContrast(resolved, [
        { fg: "nonexistent", bg: "bgPrimary", minRatio: 4.5 },
      ]),
    ).toThrow("Unknown foreground token");
  });

  it("fgOnAccent passes on fillAccent in light, dark, and acme", () => {
    const themes = [
      resolve(lightTheme, defaultPalette, defaultSlots),
      resolve(darkTheme, defaultPalette, defaultSlots),
      resolve({ ...lightTheme }, acmePalette, acmeSlots),
    ];
    for (const resolved of themes) {
      const [r] = checkContrast(resolved, [{ fg: "fgOnAccent", bg: "fillAccent", minRatio: 4.5 }]);
      expect(r.pass, `ratio ${r.ratio}`).toBe(true);
    }
  });
});

describe("body text on the status tints (D86)", () => {
  // Banner and InlineAlert set body text in fgPrimary on the tinted surfaces,
  // which the matrix gated only for fgPrimary on fillTintAccent (D62) before.
  it("gates fgPrimary on the success, warning and danger tints", () => {
    for (const bg of ["fillTintSuccess", "fillTintWarning", "fillTintDanger"]) {
      expect(
        wcagAAPairs.some((p) => p.fg === "fgPrimary" && p.bg === bg && p.minRatio === 4.5),
        `fgPrimary on ${bg} must be gated at 4.5`,
      ).toBe(true);
    }
  });
});

describe("component label pairs", () => {
  it("includes solid-variant label pairs", () => {
    const key = (p: { fg: string; bg: string }) => `${p.fg}/${p.bg}`;
    const keys = componentLabelPairs.map(key);
    expect(keys).toContain("fgOnAccent/fillAccent");
    expect(keys).toContain("fgStaticWhite/fillDanger");
    expect(keys).toContain("fgStaticWhite/fillSuccess");
    expect(keys).toContain("fgStaticBlack/fillWarning");
  });

  for (const [name, palette, slots] of [
    ["light", defaultPalette, defaultSlots],
    ["dark", defaultPalette, defaultSlots],
    ["acme", acmePalette, acmeSlots],
  ] as const) {
    it(`${name}: all component label pairs pass AA`, () => {
      const theme = name === "dark" ? darkTheme : lightTheme;
      const resolved = resolve(theme, palette, slots);
      const results = checkContrast(resolved, componentLabelPairs);
      expect(results.filter((r) => !r.pass)).toEqual([]);
    });
  }
});

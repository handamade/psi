import { wcagContrast } from "culori";
import { describe, expect, it } from "vitest";
import { checkContrast, compositeHex } from "../src/contrast-matrix.js";
import { componentTextPairs } from "../src/component-text.js";
import { buttonGroupVars } from "../src/components/button-group.js";
import { cardVars } from "../src/components/card.js";
import { chipVars } from "../src/components/chip.js";
import { compactVars } from "../src/components/density.js";
import { dividerVars } from "../src/components/divider.js";
import { componentVars } from "../src/components/registry.js";
import { resolve } from "../src/dsl/resolver.js";
import { deriveTheme } from "../src/generate/derive.js";
import { CHROMA_WORDS } from "../src/generate/types.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

type Resolved = ReturnType<typeof resolve>;

const shipped: Array<[string, Resolved]> = [
  ["light", resolve(lightTheme, defaultPalette, defaultSlots)],
  ["dark", resolve(darkTheme, defaultPalette, defaultSlots)],
  ...Object.entries(customerThemes).map(
    ([name, c]) => [name, resolve(assembleCustomerTheme(c), c.palette, c.slots)] as [string, Resolved],
  ),
];

/** A colour drawn over another, `part` of its own alpha. */
const draw = (r: Resolved, name: string, base: string, part = 1) => {
  const alpha = (r[name]!.oklch.alpha ?? 1) * part;
  return alpha >= 1 ? r[name]!.hex : compositeHex(r[name]!.hex, alpha, base);
};
const PART = /^oklch\(from var\(--psi-([a-z-]+)\) l c h \/ calc\(alpha \* ([\d.]+)\)\)$/;

describe("chip tokens (D206)", () => {
  it("aliases the control ramp, and keeps a pill in every theme", () => {
    for (const size of [24, 32, 40, 48]) {
      expect(chipVars[`${size}-height`]).toBe(`var(--psi-control-${size}-height)`);
      expect(chipVars[`${size}-font`]).toBe(`var(--psi-control-${size}-font)`);
    }
    expect(chipVars.radius).toBe("var(--psi-radius-full)");
  });

  it("is a control: 32 by default, the 24 row in compact density", () => {
    const compact = compactVars(componentVars);
    expect(compact["--psi-chip-default-height"]).toEqual({ default: "var(--psi-chip-32-height)", compact: "var(--psi-chip-24-height)" });
    expect(compact["--psi-chip-default-check-size"]!.compact).toBe("var(--psi-chip-24-check-size)");
  });

  it("takes its tint in steps up to the one the gate holds the label on", () => {
    expect(chipVars["selected-bg-active"]).toBe("var(--psi-fill-tint-accent)");
    expect(PART.exec(chipVars["selected-bg"]!)?.slice(1)).toEqual(["chip-selected-bg-active", "0.5"]);
    expect(PART.exec(chipVars["selected-bg-hover"]!)?.slice(1)).toEqual(["chip-selected-bg-active", "0.75"]);
    const surfaces = (token: string) => componentTextPairs(componentVars).filter((p) => p.token === token).map((p) => p.surface);
    expect(surfaces("chip-selected-fg")).toEqual(["chip-selected-bg-active"]);
    expect(surfaces("chip-fg-hover")).toEqual(["chip-bg-hover", "chip-bg-active"]);
  });

  it.each(shipped)("%s: the label reads on every step, on the page and on a Panel", (_name, r) => {
    for (const page of ["bgPrimary", "bgSecondary"]) {
      for (const part of [0.5, 0.75, 1]) {
        const bg = draw(r, "fillTintAccent", r[page]!.hex, part);
        expect(wcagContrast(r.fgAccentOnTint!.hex, bg), `${page} x${part}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("card tokens (D206)", () => {
  it("has one selected tint, half the accent's, whatever the pointer does", () => {
    expect(PART.exec(cardVars["selected-bg"]!)?.slice(1)).toEqual(["fill-tint-accent", "0.5"]);
    expect(Object.keys(cardVars).filter((k) => k.startsWith("selected-bg"))).toEqual(["selected-bg"]);
    expect(cardVars["selected-border"]).toBe("var(--psi-fill-accent)");
    expect(cardVars["selected-mark-fg"]).toBe("var(--psi-fg-on-accent)");
  });

  const TEXT = ["fgPrimary", "fgSecondary", "fgAccent", "fgDanger", "fgSuccess", "fgWarning"];
  const lowest = (r: Resolved, bg: string) =>
    Math.min(
      ...TEXT.map((fg) => wcagContrast(draw(r, fg, bg), bg)),
      ...["Success", "Warning", "Danger", "Accent"].map((s) => {
        const tag = draw(r, `fillTint${s}`, bg);
        return wcagContrast(draw(r, `fg${s}OnTint`, tag), tag);
      }),
    );

  it.each(shipped)("%s: any text and any subtle Tag reads on it, selected, hovered and pressed", (_name, r) => {
    for (const page of ["bgPrimary", "bgSecondary"]) {
      expect(lowest(r, draw(r, "fillTintAccent", r[page]!.hex, 0.5)), `selected on ${page}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(lowest(r, r.fillNeutral3!.hex), "hovered").toBeGreaterThanOrEqual(4.5);
    expect(lowest(r, r.fillNeutral4!.hex), "pressed").toBeGreaterThanOrEqual(4.5);
  });

  it.each(shipped)("%s: the selected edge clears 3:1 against the page and a Panel", (_name, r) => {
    for (const x of checkContrast(r, ["bgPrimary", "bgSecondary"].map((bg) => ({ fg: "fillAccent", bg, minRatio: 3 })))) {
      expect(x.ratio, x.bg).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("themes derived from a brand (D206)", () => {
  it.each(CHROMA_WORDS)("chroma %s: the chip's label and the selected card read on the page", async (chroma) => {
    const bad: string[] = [];
    for (let hue = 0; hue < 360; hue += 20) {
      await new Promise((done) => setImmediate(done));
      const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
      for (const { mode, resolved: r } of [pair.light, pair.dark]) {
        const page = r.bgPrimary!.hex;
        const full = draw(r, "fillTintAccent", page);
        const half = draw(r, "fillTintAccent", page, 0.5);
        const check = (what: string, ratio: number, min: number) => {
          if (ratio < min) bad.push(`${hue} ${mode} ${what} ${ratio.toFixed(2)}`);
        };
        check("chip pressed", wcagContrast(r.fgAccentOnTint!.hex, full), 4.5);
        for (const s of ["Success", "Warning", "Danger", "Accent"]) {
          const tag = draw(r, `fillTint${s}`, half);
          check(`${s} tag`, wcagContrast(draw(r, `fg${s}OnTint`, tag), tag), 4.5);
        }
        check("edge", wcagContrast(r.fillAccent!.hex, page), 3);
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

describe("divider and button group tokens (D206)", () => {
  it("draws the line Card and Panel draw", () => {
    expect(dividerVars.border).toBe("var(--psi-border-faint)");
    expect(componentVars.divider).toBe(dividerVars);
  });

  it("draws the line between two buttons from the label's own colour", () => {
    expect(buttonGroupVars.border).toBe("color-mix(in srgb, currentColor 24%, transparent)");
    expect(componentVars["button-group"]).toBe(buttonGroupVars);
  });
});

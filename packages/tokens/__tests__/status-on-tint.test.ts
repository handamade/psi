import { describe, expect, it } from "vitest";
import { wcagContrast } from "culori";
import {
  checkContrast, compositeHex, describeBackground, nonTextPairs, wcagAAPairs, type ContrastPair,
} from "../src/contrast-matrix.js";
import { ref, token } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { gamutWarnings } from "../src/gamut.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { gateTheme } from "../src/theme/gate.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

/** D173 — a status label sits on its own tint, and the tint on whatever is
 * behind the tag: the page, a Panel or a table row (at rest, hovered,
 * selected). The gate measured the page only, and success read 4.13 on a
 * selected row. */
const STATUSES = ["Success", "Warning", "Danger"] as const;
const SURFACES = [["bgPrimary"], ["bgSecondary"], ["fillNeutral3"], ["fillTintAccent", "bgSecondary"]];
const pairsFor = (fg: (s: string) => string): ContrastPair[] =>
  STATUSES.flatMap((s) => SURFACES.map((over) => ({ fg: fg(s), bg: `fillTint${s}`, over, minRatio: 4.5 })));
const ON_TINT = pairsFor((s) => `fg${s}OnTint`);

const themes = [
  ["light", lightTheme, defaultPalette, defaultSlots],
  ["dark", darkTheme, defaultPalette, defaultSlots],
  ...Object.entries(customerThemes).map(([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots] as const),
] as const;

describe("a gate pair's surfaces (D173)", () => {
  const r = resolve(lightTheme, defaultPalette, defaultSlots);
  const over = (name: string, below: string) => compositeHex(r[name]!.hex, r[name]!.oklch.alpha ?? 1, below);

  it("composites a translucent bg onto the surface it names", () => {
    const [got] = checkContrast(r, [{ fg: "fgSuccess", bg: "fillTintSuccess", over: ["fillNeutral3"], minRatio: 4.5 }]);
    const want = wcagContrast(r.fgSuccess!.hex, over("fillTintSuccess", r.fillNeutral3!.hex));
    expect(got!.ratio).toBeCloseTo(want, 2);
  });

  it("composites a stack, topmost first", () => {
    const [got] = checkContrast(r, [{ fg: "fgSuccess", bg: "fillTintSuccess", over: ["fillTintAccent", "bgSecondary"], minRatio: 4.5 }]);
    const row = over("fillTintAccent", r.bgSecondary!.hex);
    expect(got!.ratio).toBeCloseTo(wcagContrast(r.fgSuccess!.hex, over("fillTintSuccess", row)), 2);
    expect(got!.pass).toBe(false);
  });

  it("measures over bgPrimary when a pair names none", () => {
    const [a, b] = checkContrast(r, [
      { fg: "fgSuccess", bg: "fillTintSuccess", minRatio: 4.5 },
      { fg: "fgSuccess", bg: "fillTintSuccess", over: ["bgPrimary"], minRatio: 4.5 },
    ]);
    expect(a!.ratio).toBe(b!.ratio);
  });

  it("refuses a surface the theme does not have", () => {
    expect(() => checkContrast(r, [{ fg: "fgSuccess", bg: "fillTintSuccess", over: ["nope"], minRatio: 4.5 }])).toThrow(/nope/);
  });

  it("describes a background with the surfaces under it", () => {
    expect(describeBackground({ bg: "bgPrimary" })).toBe("bgPrimary");
    expect(describeBackground({ bg: "fillTintSuccess", over: ["fillTintAccent", "bgSecondary"] }))
      .toBe("fillTintSuccess over fillTintAccent over bgSecondary");
  });
});

describe("fg{Status}OnTint (D173)", () => {
  it("is gated at 4.5 on its tint over the page, a Panel and every table row", () => {
    expect(wcagAAPairs).toEqual(expect.arrayContaining(ON_TINT));
  });

  for (const [name, theme, palette, slots] of themes) {
    it(`${name}: clears 4.5 on all twelve, unclamped`, () => {
      const r = resolve(theme, palette, slots);
      for (const x of checkContrast(r, ON_TINT)) {
        expect(x.ratio, `${x.fg} on ${describeBackground(x)}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(gamutWarnings(r, theme, palette, slots).filter((w) => w.includes("OnTint"))).toEqual([]);
    });
  }

  it("is needed: fg{Status} itself fails on a hovered and a selected row in light", () => {
    const failing = checkContrast(resolve(lightTheme, defaultPalette, defaultSlots), pairsFor((s) => `fg${s}`))
      .filter((x) => !x.pass).map((x) => `${x.fg} on ${describeBackground(x)}`);
    expect(failing).toEqual([
      "fgSuccess on fillTintSuccess over fillNeutral3",
      "fgSuccess on fillTintSuccess over fillTintAccent over bgSecondary",
      "fgWarning on fillTintWarning over fillTintAccent over bgSecondary",
    ]);
  });

  it("renders as fg{Status} in the shipped dark themes", () => {
    for (const [name, theme, palette, slots] of themes.filter(([n]) => n === "dark" || n === "ember")) {
      const r = resolve(theme, palette, slots);
      for (const s of STATUSES) expect(r[`fg${s}OnTint`]!.hex, `${name} ${s}`).toBe(r[`fg${s}`]!.hex);
    }
  });

  it("is a text token", () => {
    for (const t of [lightTheme, darkTheme]) for (const s of STATUSES) expect(t[`fg${s}OnTint`]!.scopes).toEqual(["text"]);
  });

  it("the theme gate names the surface a label fails on", () => {
    const weak = { ...lightTheme, fgSuccessOnTint: token({ from: ref.fgSuccess, scopes: ["text"] }) };
    expect(() => gateTheme("weak", weak, defaultPalette, defaultSlots))
      .toThrow(/fgSuccessOnTint on fillTintSuccess over fillNeutral3 4\.29 \(need 4\.5\)/);
  });
});

describe("StatusTag's shapes in the gate (D173)", () => {
  it("holds each outline to 3:1 on its tag's background, tinted and solid", () => {
    expect(nonTextPairs).toEqual(expect.arrayContaining([
      { fg: "fgSuccessOnTint", bg: "fillTintSuccess", minRatio: 3 },
      { fg: "fgWarningOnTint", bg: "fillTintWarning", minRatio: 3 },
      { fg: "fgDangerOnTint", bg: "fillTintDanger", minRatio: 3 },
      { fg: "fgSecondary", bg: "fillTintNeutral", minRatio: 3 },
      { fg: "fgStaticWhite", bg: "fillSuccess", minRatio: 3 },
      { fg: "fgStaticBlack", bg: "fillWarning", minRatio: 3 },
      { fg: "fgStaticWhite", bg: "fillDanger", minRatio: 3 },
      { fg: "fgPrimary", bg: "fillTintNeutralStrong", minRatio: 3 },
    ]));
  });
});

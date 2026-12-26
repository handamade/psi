import { describe, expect, it } from "vitest";
import { checkContrast, describeBackground, nonTextPairs, tintSeparationPairs, wcagAAPairs } from "../src/contrast-matrix.js";
import { componentTextPairs } from "../src/component-text.js";
import { componentVars } from "../src/components/registry.js";
import { cap, delta, ref, set, slot, token } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { gamutWarnings } from "../src/gamut.js";
import { deriveTheme } from "../src/generate/derive.js";
import { CHROMA_WORDS } from "../src/generate/types.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { gateTheme } from "../src/theme/gate.js";
import { buildThemeCss } from "../src/theme/index.js";
import { assembleCustomerTheme, customerThemes, mergeCustomerTheme, type CustomerTheme } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

/** D197 — where a tag or a line of help text meets a tint. */
const SURFACES = [["bgPrimary"], ["bgSecondary"], ["fillNeutral3"], ["fillTintAccent", "bgSecondary"]];
const STATUS_TINTS = ["fillTintSuccess", "fillTintWarning", "fillTintDanger"];
const accentPairs = SURFACES.map((over) => ({ fg: "fgAccentOnTint", bg: "fillTintAccent", over, minRatio: 4.5 }));
const neutralPairs = SURFACES.map((over) => ({ fg: "fgSecondary", bg: "fillTintNeutral", over, minRatio: 4.5 }));
const hintPairs = STATUS_TINTS.flatMap((bg) =>
  [["bgPrimary"], ["bgSecondary"]].map((over) => ({ fg: "fgSecondary", bg, over, minRatio: 4.5 })));
const NEW_PAIRS = [...accentPairs, ...neutralPairs, ...hintPairs];

const themes = [
  ["light", lightTheme, defaultPalette, defaultSlots],
  ["dark", darkTheme, defaultPalette, defaultSlots],
  ...Object.entries(customerThemes).map(([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots] as const),
] as const;
const psi = { palette: defaultPalette, slots: defaultSlots };
const names = (c: CustomerTheme) => resolve(mergeCustomerTheme(c), c.palette, c.slots);
const misses = (c: CustomerTheme) => checkContrast(names(c), NEW_PAIRS).filter((r) => !r.pass).map((r) => `${r.fg} on ${describeBackground(r)}`);

describe("the gate (D197)", () => {
  it("holds the accent label, the neutral label and secondary text on every tint they meet", () => {
    expect(wcagAAPairs).toEqual(expect.arrayContaining(NEW_PAIRS));
    expect(nonTextPairs).toContainEqual({ fg: "fgSecondary", bg: "fillTintNeutral", minRatio: 3 });
  });

  it("holds a danger menu item on the hovered row, and the pressed one (D207)", () => {
    expect(componentTextPairs(componentVars).filter((p) => p.token === "menu-item-fg-danger").map((p) => p.surface))
      .toEqual(["menu-bg", "menu-item-bg-hover", "menu-item-bg-active"]);
  });

  for (const [name, theme, palette, slots] of themes) {
    it(`${name}: clears every pair, and clamps no accent ink`, () => {
      const r = resolve(theme, palette, slots);
      for (const x of checkContrast(r, NEW_PAIRS)) expect(x.ratio, `${x.fg} on ${describeBackground(x)}`).toBeGreaterThanOrEqual(4.5);
      expect(gamutWarnings(r, theme, palette, slots).filter((w) => w.includes("OnTint"))).toEqual([]);
    });
  }
});

describe("the neutral tint can be seen (D197)", () => {
  const status = STATUS_TINTS.flatMap((bg) => SURFACES.map((s) => ({ fg: bg, bg: s[0]!, over: s.slice(1), minRatio: 0 })));

  it("is measured against the page, a Panel and every table row", () => {
    expect(tintSeparationPairs.map((p) => describeBackground(p)))
      .toEqual(["bgPrimary", "bgSecondary", "fillNeutral3", "fillTintAccent over bgSecondary"]);
    expect(tintSeparationPairs.every((p) => p.fg === "fillTintNeutral" && p.minRatio === 1.1)).toBe(true);
  });

  for (const [name, theme, palette, slots] of themes) {
    it(`${name}: is told from each surface, and is quieter there than any status tint`, () => {
      const r = resolve(theme, palette, slots);
      for (const x of checkContrast(r, tintSeparationPairs)) {
        const where = describeBackground(x);
        expect(x.ratio, where).toBeGreaterThanOrEqual(1.1);
        const statuses = checkContrast(r, status).filter((s) => describeBackground(s) === where).map((s) => s.ratio);
        expect(x.ratio, where).toBeLessThan(Math.min(...statuses));
      }
    });
  }

  it("stops one of Psi's own themes, and only warns a consumer's", () => {
    const faint = token({ from: ref.fgPrimary, alpha: 0.01, scopes: ["surface"] });
    expect(() => gateTheme("weak", { ...lightTheme, fillTintNeutral: faint }, defaultPalette, defaultSlots))
      .toThrow(/fillTintNeutral on bgPrimary 1\.0\d \(need 1\.1\)/);
    const { warnings } = buildThemeCss("weak", { ...psi, overrides: { fillTintNeutral: faint } });
    expect(warnings.filter((w) => w.includes("fillTintNeutral"))).toHaveLength(4);
  });
});

describe("a custom theme (D197)", () => {
  it("keeps the base formulas when they pass", () => {
    for (const [base, theme] of [["light", lightTheme], ["dark", darkTheme]] as const) {
      const merged = mergeCustomerTheme({ ...psi, base });
      for (const n of ["fgAccentOnTint", "fillTintNeutral", "fgSecondary"]) expect(merged[n], `${base} ${n}`).toEqual(theme[n]);
    }
  });

  it("keeps its own accent on a tag when it passes, else moves it, from Psi's own lightness, by the least step", () => {
    // A Panel darker than the page, so its selected rows ask for more than 0.47.
    const own = (l: number, more: CustomerTheme["overrides"] = {}): CustomerTheme => ({ ...psi, overrides: {
      bgSecondary: token({ from: slot.canvas, l: delta(-0.03) }),
      fgAccent: token({ from: slot.accent, l: set(l), c: cap(0.15) }), ...more,
    } });
    expect(names(own(0.38)).fgAccentOnTint!.hex).toBe(names(own(0.38)).fgAccent!.hex);
    const accentMisses = (c: CustomerTheme) => misses(c).filter((m) => m.startsWith("fgAccentOnTint"));
    expect(accentMisses(own(0.48))).toEqual([]);
    const l = (mergeCustomerTheme(own(0.48)).fgAccentOnTint!.l as { value: number }).value;
    expect(l).toBeLessThan(0.47);
    expect(accentMisses(own(0.48, { fgAccentOnTint: token({ from: slot.accent, l: set(l + 0.01), c: cap(0.15) }) }))).not.toEqual([]);
  });

  it("still builds, with a warning, when its own accent tint is too strong for any accent label", () => {
    // Found by a sweep of random themes that built on 0.46.0: white itself reads 4.49 on the selected row.
    const { warnings } = buildThemeCss("strong", {
      base: "dark",
      palette: { ...defaultPalette, brand: { l: 0.548, c: 0.142, h: 341.6 }, night: { l: 0.187, c: 0, h: 59 } },
      slots: { ...defaultSlots, accent: "brand", ink: "night" },
      overrides: {
        fgAccent: token({ from: slot.accent, l: set(0.883), c: cap(0.106) }),
        fillTintAccent: token({ from: ref.fgAccent, alpha: 0.299 }),
      },
    });
    expect(warnings.filter((w) => w.includes("fgAccentOnTint on fillTintAccent over fillTintAccent over bgSecondary"))).toHaveLength(1);
  });

  it("raises secondary text by hundredths where its surfaces ask for more", () => {
    // A darker page than Psi's, with a paler ink: 72% reads under 4.5 on the danger tint.
    const c: CustomerTheme = { ...psi, overrides: { fgPrimary: token({ from: slot.ink, l: set(0.33), c: set(0.03) }) } };
    const merged = mergeCustomerTheme(c);
    expect(merged.fgSecondary!.alpha).toBeGreaterThan(0.72);
    expect(misses(c)).toEqual([]);
    const less = { ...c, overrides: { ...c.overrides, fgSecondary: token({ from: ref.fgPrimary, alpha: Math.round(merged.fgSecondary!.alpha! * 100 - 1) / 100 }) } };
    expect(checkContrast(names(less), hintPairs).some((r) => !r.pass)).toBe(true);
  });

  it("never moves secondary text the theme sets, thins the tag's tint under it, and still builds", () => {
    // The old formula: right on the page and on every fill, 4.40 on the neutral tint, 4.34 on the danger one.
    const own = token({ from: ref.fgPrimary, alpha: 0.7 });
    const c: CustomerTheme = { ...psi, overrides: { fgSecondary: own } };
    const merged = mergeCustomerTheme(c);
    expect(merged.fgSecondary!.alpha).toBe(0.7);
    expect(merged.fillTintNeutral!.alpha).toBeLessThan(0.06);
    expect(checkContrast(names(c), neutralPairs).filter((r) => !r.pass)).toEqual([]);
    const { warnings } = buildThemeCss("own-secondary", c);
    expect(warnings.some((w) => /fgSecondary on fillTintDanger over bgPrimary is 4\.34 \(need 4\.5\)/.test(w))).toBe(true);
  });

  it("the same miss stops one of Psi's own themes", () => {
    const weak = { ...lightTheme, fgSecondary: token({ from: ref.fgPrimary, alpha: 0.7, scopes: ["text"] }) };
    expect(() => gateTheme("weak", weak, defaultPalette, defaultSlots)).toThrow(/fgSecondary on fillTintDanger over bgPrimary 4\.34 \(need 4\.5\)/);
  });

  // Four that built on 0.46.0 and that the independent review found stopped.
  const danger = (l: number, c: number) => token({ from: slot.danger, l: set(l), c: cap(c) });
  const menuRatios = (c: CustomerTheme) => checkContrast(names(c), [
    { fg: "fgDangerOnTint", bg: "bgSecondary", minRatio: 4.5 },
    { fg: "fgDangerOnTint", bg: "fillNeutral3", minRatio: 4.5 },
  ]).map((r) => r.ratio);

  it.each([
    ["light", { fgDanger: danger(0.55, 0.2), fillTintDanger: danger(0.97, 0.01) }],
    ["dark", { fgDanger: danger(0.63, 0.2), fillTintDanger: danger(0.16, 0.03) }],
  ] as const)("solves a danger item for the hovered row when its danger tint is solid, on the %s base", (base, overrides) => {
    const c: CustomerTheme = { ...psi, base, overrides };
    expect(() => buildThemeCss("solid", c)).not.toThrow();
    expect(Math.min(...menuRatios(c))).toBeGreaterThanOrEqual(4.5);
  });

  it("still builds, with a warning, when its own danger label is under 4.5:1 on a hovered menu row", () => {
    const c: CustomerTheme = { ...psi, overrides: { fgDangerOnTint: danger(0.55, 0.2), fillTintDanger: danger(0.97, 0.01) } };
    expect(buildThemeCss("own-danger", c).warnings.filter((w) => w.includes("--psi-menu-item-fg-danger on --psi-menu-item-bg-hover")))
      .toEqual([expect.stringMatching(/^tints in "own-danger": .* is 4\.\d+ \(need 4\.5\); to cure it, set overrides\.fgDangerOnTint to token\(.+\)$/)]);
  });

  it("thins the neutral tint for the page and a Panel when no tint passes on a row", () => {
    const flat = Object.fromEntries([3, 4, 5, 6].map((n) => [`fillNeutral${n}`, token({ from: slot.canvas, l: set(0.965) })]));
    const c: CustomerTheme = { ...psi, overrides: {
      ...flat,
      fgSecondary: token({ from: ref.fgPrimary, alpha: 0.68 }),
      fillTintAccent: token({ from: ref.fgAccent, alpha: 0.16 }),
    } };
    const { warnings } = buildThemeCss("flat", c);
    const missed = checkContrast(names(c), neutralPairs).filter((r) => !r.pass).map((r) => describeBackground(r));
    expect(missed).not.toContain("fillTintNeutral over bgPrimary");
    expect(missed).not.toContain("fillTintNeutral over bgSecondary");
    expect(warnings.some((w) => w.includes("fgSecondary on fillTintNeutral over fillTintAccent over bgSecondary"))).toBe(true);
  });

  it("is told when its own menu colours do not read together", () => {
    expect(() => buildThemeCss("menu", { ...psi, componentOverrides: { "menu-item-fg-danger": "var(--psi-fg-tertiary)" } }))
      .toThrow(/--psi-menu-item-fg-danger on --psi-menu-item-bg-hover/);
  });
});

describe("themes derived from a brand (D197)", () => {
  it.each(CHROMA_WORDS)("chroma %s: every pair passes and the tint shows, over 24 hues in both modes", async (chroma) => {
    const bad: string[] = [];
    for (let hue = 0; hue < 360; hue += 15) {
      await new Promise((done) => setImmediate(done));
      const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
      for (const { mode, resolved } of [pair.light, pair.dark]) {
        const menu = ["bgSecondary", "fillNeutral3"].map((bg) => ({ fg: "fgDangerOnTint", bg, minRatio: 4.5 }));
        for (const r of checkContrast(resolved, [...NEW_PAIRS, ...menu, ...tintSeparationPairs])) {
          if (!r.pass) bad.push(`${hue} ${mode} ${r.fg} on ${describeBackground(r)} ${r.ratio}`);
        }
      }
    }
    expect(bad).toEqual([]);
  }, 60_000);
});

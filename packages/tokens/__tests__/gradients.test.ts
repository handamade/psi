import { describe, expect, it } from "vitest";
import { interpolate, oklch } from "culori";
import { emitGradientCSS, emitThemeCSS, tokenVar } from "../src/emit/css.js";
import { emitDTCG } from "../scripts/emit-dtcg.js";
import { emitResolvedJSON } from "../scripts/emit-json.js";
import { emitUtilitiesCSS, emitUtilitiesRoster } from "../scripts/emit-utilities.js";
import { cap, delta, ref, set, token } from "../src/dsl/builders.js";
import { resolve, type ResolvedTheme } from "../src/dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef } from "../src/dsl/types.js";
import { deriveTheme } from "../src/generate/derive.js";
import {
  checkGradients, distance, gradientBend, gradientCSS, gradientLoss, gradientMix, gradientSamples, gradientStops, GRADIENTS, GRADIENT_NAMES, GRADIENT_TOKENS, hueTurn,
} from "../src/gradients.js";
import { componentVars } from "../src/components/registry.js";
import { unclamped } from "../src/gamut.js";
import { contrastOf } from "../src/generate/solve.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { buildThemeCss, checkThemeCss, ThemeGateError, type CustomerTheme } from "../src/theme/index.js";
import { assembleCustomerTheme, customerThemes } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

const shipped: Record<string, { def: ThemeDef; palette: Palette; slots: SlotMap }> = {
  light: { def: lightTheme, palette: defaultPalette, slots: defaultSlots },
  dark: { def: darkTheme, palette: defaultPalette, slots: defaultSlots },
  ...Object.fromEntries(Object.entries(customerThemes).map(([name, c]) =>
    [name, { def: assembleCustomerTheme(c), palette: c.palette, slots: c.slots }])),
};
const resolvedOf = (name: string): ResolvedTheme => {
  const { def, palette, slots } = shipped[name]!;
  return resolve(def, palette, slots);
};

/** Every brand a person is likely to make: all hues, three strengths, both modes. */
const brands = Array.from({ length: 24 }, (_, i) => i * 15).flatMap((hue) =>
  (["muted", "balanced", "vivid"] as const).flatMap((chroma) => {
    const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "brand" });
    return [pair.light, pair.dark].map((m) => ({ label: `${hue} ${chroma} ${m.mode}`, resolved: m.resolved }));
  }));
const everyTheme = [...Object.keys(shipped).map((label) => ({ label, resolved: resolvedOf(label) })), ...brands];

const steps = (hues: number[]) => hues.slice(1).map((h, i) => ((h - hues[i]! + 540) % 360) - 180);

describe("the gradients of every theme (D234)", () => {
  it("has the ends of all three, as surfaces", () => {
    for (const { def } of Object.values(shipped)) {
      for (const name of GRADIENT_TOKENS) expect(def[name]?.scopes, name).toEqual(["surface"]);
    }
  });

  it("starts the promo at the accent fill, whose label it carries, and ends the hero in the page", () => {
    for (const { label, resolved } of everyTheme) {
      // The same to the eye: an accent outside sRGB is held to it to four decimals.
      expect(distance(resolved.gradientPromoFrom!.hex, resolved.fillAccent!.hex), label).toBeLessThan(0.2);
      expect(resolved.gradientHeroTo!.hex, label).toBe(resolved.bgPrimary!.hex);
    }
  });

  it("keeps every text on it readable at every point, in the theme and in any brand", () => {
    for (const { label, resolved } of everyTheme) {
      const found = checkGradients(resolved);
      expect(found.length, label).toBe(9);
      for (const r of found) expect(r.pass, `${label}: ${r.fg} on ${r.bg} is ${r.ratio}`).toBe(true);
    }
  });

  it("keeps its colour in the middle, where the usual mix loses some", () => {
    for (const name of Object.keys(shipped)) {
      const [from, to] = [resolvedOf(name).gradientPromoFrom!, resolvedOf(name).gradientPromoTo!];
      const middle = oklch(gradientSamples(resolvedOf(name), "promo")[32]!)!.c;
      const usual = oklch(interpolate([from.hex, to.hex], "rgb")(0.5) as never)!.c;
      expect(middle, name).toBeGreaterThan(usual);
      expect(middle, name).toBeGreaterThan(Math.min(from.oklch.c, to.oklch.c) - 0.01);
    }
  });

  it("goes one way round, through no more hues than it says", () => {
    for (const { label, resolved } of everyTheme) {
      for (const name of ["promo", "feature"] as const) {
        const [from, to] = [resolved[GRADIENTS[name].from]!.oklch, resolved[GRADIENTS[name].to]!.oklch];
        const turn = Math.abs(((to.h - from.h + 540) % 360) - 180);
        expect(turn, `${label} ${name}`).toBeLessThanOrEqual(name === "promo" ? 60.01 : 80.01);
      }
    }
    // Measured on what is drawn, where the accent has a hue to speak of.
    for (const name of Object.keys(shipped)) {
      const way = steps(gradientMix(resolvedOf(name), "promo").map((c) => oklch(c)!.h!));
      const sign = Math.sign(way.reduce((a, b) => a + b, 0));
      for (const step of way) expect(step * sign, name).toBeGreaterThan(-1);
    }
  });

  it("turns away from olive from either side", () => {
    expect([260, 150, 110, 329].map(hueTurn)).toEqual([1, 1, 1, 1]);
    expect([40, 0, 109, 330, -20].map(hueTurn)).toEqual([-1, -1, -1, -1, -1]);
  });

  it("asks for no colour that a screen has to move far", () => {
    for (const { label, resolved } of everyTheme) {
      for (const name of GRADIENT_NAMES) expect(gradientLoss(resolved, name), `${label} ${name}`).toBeLessThanOrEqual(1);
    }
  });

  it("has no edge across it, where a channel that was cut starts to show", () => {
    for (const { label, resolved } of everyTheme) {
      for (const name of GRADIENT_NAMES) expect(gradientBend(resolved, name), `${label} ${name}`).toBeLessThanOrEqual(1);
    }
  });

  it("draws the true mix, however the browser goes from one stop to the next", () => {
    for (const { label, resolved } of everyTheme) {
      for (const name of GRADIENT_NAMES) {
        const mix = gradientMix(resolved, name);
        const drawn = gradientSamples(resolved, name);
        const worst = Math.max(...drawn.map((c, i) => distance(c, mix[i % mix.length]!)));
        expect(worst, `${label} ${name}`).toBeLessThan(0.7);
      }
    }
  });
});

const brand: CustomerTheme = customerThemes.acme!;
const withOwn = (overrides: ThemeDef): CustomerTheme => ({ ...brand, overrides: { ...brand.overrides, ...overrides } });

describe("the gate measures the whole way (D234)", () => {
  it("finds a middle that text does not read on, between two ends where it does", () => {
    // OKLCH goes through a green that is lighter to the eye than either end.
    const resolved = { ...resolvedOf("light") };
    const at = (h: number) => resolve({ x: token({ from: ref.y!, l: set(0.565), c: set(0.12), h: set(h) }), y: lightTheme.bgPrimary! }, defaultPalette, defaultSlots).x!;
    resolved.gradientPromoFrom = at(100);
    resolved.gradientPromoTo = at(250);
    for (const end of [resolved.gradientPromoFrom, resolved.gradientPromoTo]) {
      expect(contrastOf(resolved.fgOnAccent!.hex, end.hex)).toBeGreaterThanOrEqual(4.5);
    }
    const missed = checkGradients(resolved).filter((r) => !r.pass);
    expect(missed.map((r) => `${r.fg} on ${r.bg}`)).toEqual(["fgOnAccent on gradientPromo"]);
  });

  it("measures what is drawn when the accent is outside sRGB, and says nothing more about it", () => {
    for (const [l, c, h] of [[0.55, 0.3, 120], [0.6, 0.35, 310], [0.55, 0.25, 120]] as const) {
      const loud: Palette = { ...defaultPalette, [defaultSlots.accent]: { l, c, h } };
      const theme: CustomerTheme = { palette: loud, slots: defaultSlots };
      const def = assembleCustomerTheme(theme);
      const raw = unclamped(def, loud, defaultSlots);
      const resolved = resolve(def, loud, defaultSlots);
      for (const name of GRADIENT_TOKENS) expect(raw(name).c, `${h} ${name}`).toBeCloseTo(resolved[name]!.oklch.c, 3);
      const { details } = buildThemeCss("loud", theme);
      expect(details.filter((d) => d.code === "gamut" && d.token.startsWith("gradient"))).toEqual([]);
    }
  });

  it("refuses a brand whose own gradient hides its text, and says what to do", () => {
    const pale = withOwn({ gradientPromoTo: token({ from: ref.fillAccent!, l: set(0.9), c: cap(0.05) }) });
    expect(() => buildThemeCss("pale", pale)).toThrow(ThemeGateError);
    expect(() => buildThemeCss("pale", pale)).toThrow(/fgOnAccent on gradientPromo 1\.\d+ \(need 4\.5\)/);
    expect(() => buildThemeCss("pale", pale)).toThrow(/leave `?gradientPromoFrom`? and `?gradientPromoTo`? out/);
  });

  it("keeps a brand's own colour that reads, with the token's scopes", () => {
    const own = token({ from: ref.fillAccent!, l: delta(-0.05), h: delta(20) });
    const def = assembleCustomerTheme(withOwn({ gradientPromoTo: own }));
    expect(def.gradientPromoTo).toEqual({ ...own, scopes: ["surface"] });
    expect(def.gradientFeatureTo).toBeDefined();
    expect(() => buildThemeCss("own", withOwn({ gradientPromoTo: own }))).not.toThrow();
  });

  it("lets one of a brand's own ends be made from the other", () => {
    const def = assembleCustomerTheme(withOwn({
      gradientPromoFrom: token({ from: ref.fillAccent!, l: delta(-0.1) }),
      gradientPromoTo: token({ from: ref.gradientPromoFrom!, h: delta(30) }),
    }));
    expect(() => resolve(def, brand.palette, brand.slots)).not.toThrow();
  });

  it("does not repeat a text that already misses on the flat colour", () => {
    const faint = withOwn({ fgAccent: token({ from: ref.fillAccent!, l: set(0.8), c: cap(0.05) }) });
    try {
      buildThemeCss("faint", faint);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ThemeGateError);
      const { contrastFailures } = e as ThemeGateError;
      expect(contrastFailures.some((r) => r.fg === "fgAccent" && r.bg === "bgPrimary")).toBe(true);
      expect(contrastFailures.some((r) => r.bg.startsWith("gradient"))).toBe(false);
    }
  });

  it("gives a grey brand a grey gradient", () => {
    const grey: Palette = { ...defaultPalette, [defaultSlots.accent]: { l: 0.45, c: 0, h: 0 } };
    const { css } = buildThemeCss("grey", { palette: grey, slots: defaultSlots });
    expect(css).toContain("--psi-gradient-promo-to:");
    const resolved = resolve(assembleCustomerTheme({ palette: grey, slots: defaultSlots }), grey, defaultSlots);
    for (const name of GRADIENT_NAMES) for (const hex of gradientStops(resolved, name)) expect(oklch(hex)!.c).toBeLessThan(0.02);
  });
});

describe("what is written (D234)", () => {
  const css = emitThemeCSS("light", lightTheme, defaultPalette, defaultSlots, "light");

  it("writes the ends in the theme, and the gradient once for every theme", () => {
    for (const name of GRADIENT_TOKENS) expect(css).toContain(`${tokenVar(name)}: `);
    const shared = emitGradientCSS();
    expect(shared).toContain(":where(:root, [data-psi-theme]) {");
    for (const name of GRADIENT_NAMES) expect(shared).toContain(`--psi-gradient-${name}: ${gradientCSS(name)};`);
    expect(gradientCSS("promo")).toMatch(/^linear-gradient\(120deg, var\(--psi-gradient-promo-from\), color-mix\(in oklch, var\(--psi-gradient-promo-from\), var\(--psi-gradient-promo-to\) 12\.5%\), .*, var\(--psi-gradient-promo-to\)\)$/);
    expect(gradientCSS("hero")).toContain("color-mix(in oklab, ");
  });

  it("keeps Psi's ends from a theme that was built without any", () => {
    // light.css is on `:root`, which a page with an older theme on it also is.
    const [before, after] = css.split('  :root:not([data-psi-theme]), [data-psi-theme="light"] {');
    expect(before).not.toContain("--psi-gradient");
    for (const name of GRADIENT_TOKENS) {
      expect(after).toContain(`${tokenVar(name)}: `);
      expect(emitGradientCSS().split(":where(:root")[0]).toContain(`${tokenVar(name)}: initial;`);
    }
    expect(emitThemeCSS("dark", darkTheme, defaultPalette, defaultSlots, "dark")).not.toContain(":root");
  });

  it("never asks the browser to mix a gradient in OKLCH, which WebKit draws with a rainbow at hue 0", () => {
    for (const name of GRADIENT_NAMES) expect(gradientCSS(name)).not.toMatch(/deg in /);
  });

  it("is what psi-theme check asks an older theme file for", () => {
    const old = css.replace(/^.*--psi-gradient.*$/gm, "").replace(/:root, /g, "").replace(/"light"/g, '"old"');
    const [found] = checkThemeCss(old);
    expect(found!.missing).toEqual(GRADIENT_TOKENS.map(tokenVar));
    expect(checkThemeCss(css)[0]!.missing).toEqual([]);
  });

  it("is in the resolved file, with the text that belongs to it and its worst contrast", () => {
    const { gradients } = JSON.parse(emitResolvedJSON("light", resolvedOf("light"), "light"));
    expect(Object.keys(gradients)).toEqual(["hero", "promo", "feature"]);
    expect(gradients.promo).toMatchObject({ angle: 120, mix: "oklch", text: "fgOnAccent", token: "--psi-gradient-promo", class: "psi-gradient-promo" });
    expect(gradients.promo.stops).toHaveLength(9);
    expect(gradients.promo.contrast).toEqual([{ fg: "fgOnAccent", ratio: expect.any(Number), minRatio: 4.5 }]);
  });

  it("is in the DTCG file as a gradient", () => {
    const dtcg = JSON.parse(emitDTCG("light", resolvedOf("light")));
    expect(Object.keys(dtcg.color.gradient)).toHaveLength(6);
    expect(dtcg.gradient.promo.$type).toBe("gradient");
    expect(dtcg.gradient.promo.$value[0]).toEqual({ color: resolvedOf("light").fillAccent!.hex, position: 0 });
    expect(dtcg.gradient.promo.$value.at(-1).position).toBe(1);
  });

  it("is among a brand's worked-out properties", () => {
    const { light } = deriveTheme({ hue: 200, chroma: "vivid", mode: "light", radius: 8, name: "brand" });
    expect(light.customProperties["--psi-gradient-hero"]).toMatch(/^linear-gradient\(180deg(, #[0-9a-f]{6}){9}\)$/);
  });
});

describe("the utility classes (D234)", () => {
  const css = emitUtilitiesCSS();
  const rule = (selector: string) => css.split("\n").filter((l) => l.trim().startsWith(`${selector} {`)).map((l) => l.trim());

  it("sets the flat colour, the gradient and the text for each", () => {
    for (const name of GRADIENT_NAMES) {
      const text = tokenVar(GRADIENTS[name].marks[0].fg);
      expect(rule(`.psi-gradient-${name}`)[0]).toContain(`background-image: var(--psi-gradient-${name}); color: var(${text});`);
    }
    expect(emitUtilitiesRoster().classes).toEqual(expect.arrayContaining(GRADIENT_NAMES.map((n) => `psi-gradient-${n}`)));
  });

  it("gives Psi's own parts on the promo the text that reads there, and gives it back in a popup", () => {
    const [promo] = rule(".psi-gradient-promo");
    const [popup] = rule(".psi-gradient-promo :is([popover], dialog, .psi-gradient-hero, .psi-gradient-feature)");
    const set = [...promo!.matchAll(/(--psi-[\w-]+): /g)].map((m) => m[1]!);
    expect(set).toContain("--psi-text-fg");
    const defaults = Object.fromEntries(Object.entries(componentVars).flatMap(([c, vars]) => Object.entries(vars).map(([k, v]) => [`--psi-${c}-${k}`, v])));
    for (const name of set) {
      expect(defaults[name], name).toBeDefined();
      expect(popup).toContain(`${name}: ${defaults[name]};`);
    }
  });

  it("is a plain surface in forced colours and in print", () => {
    for (const query of ["@media (forced-colors: active)", "@media print"]) {
      const block = css.slice(css.lastIndexOf(`${query} {`)).split("\n  }")[0]!;
      expect(block, query).toContain(":is(.psi-gradient-hero, .psi-gradient-promo, .psi-gradient-feature) { background-image: none;");
    }
    expect(css.slice(css.lastIndexOf("@media print {"))).toContain("color: var(--psi-fg-primary)");
  });
});

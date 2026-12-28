import { formatHex, interpolate, wcagContrast } from "culori";
import { describe, expect, it } from "vitest";
import { buttonVars, SIDE_BUTTON_STATES } from "../src/components/button.js";
import { compactVars } from "../src/components/density.js";
import { priceVars } from "../src/components/price.js";
import { componentVars } from "../src/components/registry.js";
import { componentTextPairs } from "../src/component-text.js";
import { checkContrast, compositeHex, describeBackground } from "../src/contrast-matrix.js";
import { checkDirection, describeDirection, sideButtonPairs } from "../src/direction.js";
import { set, slot, token } from "../src/dsl/builders.js";
import { resolve } from "../src/dsl/resolver.js";
import { deriveTheme } from "../src/generate/derive.js";
import { CHROMA_WORDS } from "../src/generate/types.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { buildThemeCss } from "../src/theme/index.js";
import { assembleCustomerTheme, customerThemes, type CustomerTheme } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

const light = resolve(lightTheme, defaultPalette, defaultSlots);

describe("a contrast pair with a strength and a mix (D223)", () => {
  const over = ["bgSecondary"];
  it("draws the background at that many times its alpha, and says so", () => {
    const pair = { fg: "fgBuy", bg: "fillTintBuy", over, minRatio: 4.5 };
    const ground = compositeHex(light.fillTintBuy!.hex, light.fillTintBuy!.oklch.alpha! * 2, light.bgSecondary!.hex);
    const [plain, strong] = checkContrast(light, [pair, { ...pair, strength: 2 }]);
    expect(strong!.ratio).toBeCloseTo(wcagContrast(light.fgBuy!.hex, ground), 1);
    expect(strong!.ratio).toBeLessThan(plain!.ratio);
    expect(describeBackground({ ...pair, strength: 2 })).toBe("fillTintBuy at 2 times its strength over bgSecondary");
  });

  it("stops at solid", () => {
    const pair = { fg: "fgPrimary", bg: "fillTintBuy", over, minRatio: 4.5 };
    const [solid, past] = checkContrast(light, [{ ...pair, strength: 1 / light.fillTintBuy!.oklch.alpha! }, { ...pair, strength: 40 }]);
    expect(past!.ratio).toBe(solid!.ratio);
  });

  it("mixes the text as color-mix does, and names an ink it does not know", () => {
    const pair = { fg: "fgBuy", bg: "bgPrimary", minRatio: 4.5, mixed: { share: 0.55, with: "fgPrimary" } };
    const ink = formatHex(interpolate([light.fgPrimary!.hex, light.fgBuy!.hex], "oklab")(0.55))!;
    expect(checkContrast(light, [pair])[0]!.ratio).toBeCloseTo(wcagContrast(ink, light.bgPrimary!.hex), 1);
    expect(() => checkContrast(light, [{ ...pair, mixed: { share: 0.5, with: "nope" } }])).toThrow(/nope/);
  });
});

describe("buy and sell buttons (D223)", () => {
  it.each(["buy", "sell"])("%s takes D194's colours, and its states come from its own tokens", (side) => {
    expect(buttonVars[`${side}-bg`]).toBe(`var(--psi-fill-tint-${side})`);
    expect(buttonVars[`${side}-fg`]).toBe(`var(--psi-fg-${side})`);
    expect(buttonVars[`${side}-bg-hover`]).toBe(`oklch(from var(--psi-button-${side}-bg) l c h / calc(alpha * 1.5))`);
    expect(buttonVars[`${side}-bg-active`]).toBe(`oklch(from var(--psi-button-${side}-bg) l c h / calc(alpha * 2))`);
    expect(buttonVars[`${side}-fg-hover`]).toBe(`color-mix(in oklab, var(--psi-button-${side}-fg) 85%, var(--psi-fg-primary))`);
    // Not 55.00000000000001, which is what 0.55 * 100 is.
    expect(buttonVars[`${side}-fg-active`]).toBe(`color-mix(in oklab, var(--psi-button-${side}-fg) 55%, var(--psi-fg-primary))`);
  });

  it("holds the label and a Price's triangle in both states, on the page, a Panel, and a row hovered and selected", () => {
    expect(sideButtonPairs).toHaveLength(2 * 2 * 4 * 3);
    for (const { tint, ink } of Object.values(SIDE_BUTTON_STATES)) {
      expect(sideButtonPairs.filter((p) => p.strength === tint && p.mixed?.share === ink && p.minRatio === 4.5)).toHaveLength(8);
      expect(sideButtonPairs.filter((p) => p.strength === tint && p.fg === "fgUp" && p.minRatio === 3)).toHaveLength(8);
    }
  });

  const shipped = [
    ["light", lightTheme, defaultPalette, defaultSlots],
    ["dark", darkTheme, defaultPalette, defaultSlots],
    ...Object.entries(customerThemes).map(([name, c]) => [name, assembleCustomerTheme(c), c.palette, c.slots]),
  ] as Array<[string, typeof lightTheme, typeof defaultPalette, typeof defaultSlots]>;

  it.each(shipped)("%s passes in every preset, on a selected card too", (_name, theme, palette, slots) => {
    for (const { preset, resolved } of checkDirection(theme, palette, slots)) {
      expect(checkContrast(resolved, [...sideButtonPairs]).filter((r) => !r.pass), preset).toEqual([]);
      // A selected Card is half the accent tint over the page.
      const card = compositeHex(resolved.fillTintAccent!.hex, resolved.fillTintAccent!.oklch.alpha! / 2, resolved.bgPrimary!.hex);
      const onCard = { ...resolved, bgPrimary: { ...resolved.bgPrimary!, hex: card } };
      const pairs = sideButtonPairs.filter((p) => p.over![0] === "bgPrimary");
      expect(checkContrast(onCard, pairs).filter((r) => !r.pass), `${preset} card`).toEqual([]);
    }
  });

  it.each(CHROMA_WORDS)("passes in themes generated from a brand, chroma %s", (chroma) => {
    const missed: string[] = [];
    for (let hue = 0; hue < 360; hue += 60) {
      const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
      for (const { mode, customerTheme: theme } of [pair.light, pair.dark]) {
        for (const report of checkDirection(assembleCustomerTheme(theme), theme.palette, theme.slots)) {
          missed.push(...describeDirection(report).map((line) => `${mode} ${hue}: ${line}`));
        }
      }
    }
    expect(missed).toEqual([]);
  }, 30_000);

  /** A theme whose own buy ink is too light. */
  const faint: CustomerTheme = {
    palette: defaultPalette, slots: defaultSlots,
    overrides: { fgBuy: token({ from: slot.accent, l: set(0.6) }) },
  };

  it("fails one of Psi's themes on a miss, and warns a consumer's", () => {
    const theme = assembleCustomerTheme(faint);
    const failures = checkDirection(theme, faint.palette, faint.slots)[0]!.failures.filter((f) => f.strength);
    expect(failures.length).toBeGreaterThan(0);
    expect(() => gateTheme("t", theme, faint.palette, faint.slots)).toThrow(ThemeGateError);
    expect(buildThemeCss("t", faint).warnings.some((w) => /market colours in "t": fgBuy on fillTint/.test(w))).toBe(true);
  });

  it("says what cures a theme's buy ink or move, in every state of the button", () => {
    for (const name of ["fgBuy", "fgUp"] as const) {
      const theme: CustomerTheme = { palette: defaultPalette, slots: defaultSlots, overrides: { [name]: { ...lightTheme[name]!, l: set(0.6) } } };
      const missed = buildThemeCss("t", theme).details.filter((d) => d.code === "contrast");
      expect(missed.some((d) => d.bg.includes("fillTint")), name).toBe(true);
      for (const d of missed) expect(d.cure?.overrides?.[name], d.message).toBeDefined();
      const cured = { ...theme, overrides: { ...theme.overrides, ...missed[0]!.cure!.overrides } };
      expect(buildThemeCss("t", cured).details.filter((d) => d.code === "contrast"), name).toEqual([]);
    }
  });

  it("says when the ink it measured is a mix, and keeps a 3:1 mark apart from text", () => {
    const at = { bg: "fillTintBuy", over: ["bgPrimary"], pass: false };
    const lines = describeDirection({
      preset: "green-up", resolved: light, distances: [],
      failures: [
        { ...at, fg: "fgBuy", minRatio: 4.5, ratio: 3.8, strength: 2, mixed: { share: 0.55, with: "fgPrimary" } },
        { ...at, fg: "fgUp", minRatio: 4.5, ratio: 2.26 },
        { ...at, fg: "fgUp", minRatio: 3, ratio: 1.84, strength: 2 },
      ],
    });
    expect(lines).toEqual([
      "fgBuy (55%, the rest fgPrimary) on fillTintBuy at 2 times its strength over bgPrimary is 3.8 in green-up (need 4.5)",
      "fgUp on fillTintBuy over bgPrimary is 2.26 in green-up (need 4.5)",
      "fgUp on fillTintBuy at 2 times its strength over bgPrimary is 1.84 in green-up (need 3)",
    ]);
  });

  it("keeps a label a theme sets itself in every state", () => {
    const { css } = buildThemeCss("own", {
      palette: defaultPalette, slots: defaultSlots,
      componentOverrides: { "button-buy-bg": "#1d4ed8", "button-buy-fg": "#ffffff" },
    });
    expect(css).toContain("--psi-button-buy-fg-hover: var(--psi-button-buy-fg);");
    expect(css).toContain("--psi-button-buy-fg-active: var(--psi-button-buy-fg);");
    // D239: and the large digits of a price in it, on that side alone.
    expect(css).toContain("--psi-price-buy-pip-fg: currentColor;");
    expect(css).not.toContain("--psi-price-sell-pip-fg");
  });

  it("holds the large digits' colour a theme sets itself on its own button (D239)", () => {
    const build = (pip: string) => buildThemeCss("own", {
      palette: defaultPalette, slots: defaultSlots,
      componentOverrides: { "button-buy-bg": "#1d4ed8", "button-buy-fg": "#ffffff", "price-buy-pip-fg": pip },
    });
    expect(build("#fde68a").css).toContain("--psi-price-buy-pip-fg: #fde68a;");
    expect(() => build("#1e293b")).toThrow(/price-buy-pip-fg/);
  });
});

describe("price tokens (D223)", () => {
  it("has two text styles a size, and compact density gives the default the 18 row", () => {
    expect(priceVars["default-font"]).toBe(priceVars["24-font"]);
    expect(priceVars["default-pip-font"]).toBe(priceVars["24-pip-font"]);
    const compact = compactVars(componentVars);
    expect(compact["--psi-price-default-font"]!.compact).toBe(priceVars["18-font"]);
    expect(compact["--psi-price-default-pip-font"]!.compact).toBe(priceVars["18-pip-font"]);
    expect(compact["--psi-button-caption-padding-block"]).toEqual({ default: "var(--psi-space-4)", compact: "var(--psi-space-2)" });
  });

  it("holds the move's colours and the stale ink on the page and a Panel", () => {
    const pairs = componentTextPairs(componentVars).filter((p) => p.token.startsWith("price-"));
    expect(pairs.map((p) => `${p.token} ${p.surface}`)).toEqual(
      ["up", "down", "stale", "pip"].flatMap((k) => [`price-${k}-fg bg-primary`, `price-${k}-fg bg-secondary`]),
    );
  });

  it("holds the pips' own colour on every ground of a buy and a sell button (D239)", () => {
    const pairs = sideButtonPairs.filter((p) => p.mixed).map((p) => ({ ...p, fg: "fgPrimary", mixed: undefined }));
    expect(pairs.length).toBeGreaterThan(0);
    for (const theme of [lightTheme, darkTheme]) {
      for (const { preset, resolved } of checkDirection(theme, defaultPalette, defaultSlots)) {
        const lowest = Math.min(...checkContrast(resolved, pairs).map((r) => r.ratio));
        expect(lowest, preset).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

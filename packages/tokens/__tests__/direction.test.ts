import { describe, expect, it } from "vitest";
import {
  checkDirection, describeDirection, directionPairs, directionPreset, DIRECTION_PRESETS, DIRECTION_TOKENS, SIDE_TOKENS,
} from "../src/direction.js";
import { resolve } from "../src/dsl/resolver.js";
import { ref, set, token, slot } from "../src/dsl/builders.js";
import { gamutWarnings } from "../src/gamut.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { lightTheme } from "../src/themes/light.js";
import { darkTheme } from "../src/themes/dark.js";
import { assembleCustomerTheme, customerThemes, type CustomerTheme } from "../src/themes/customers/index.js";
import { gateTheme, ThemeGateError } from "../src/theme/gate.js";
import { buildThemeCss } from "../src/theme/index.js";

const shipped = [
  { name: "light", theme: lightTheme, palette: defaultPalette, slots: defaultSlots },
  { name: "dark", theme: darkTheme, palette: defaultPalette, slots: defaultSlots },
  ...Object.entries(customerThemes).map(([name, c]) => ({
    name, theme: assembleCustomerTheme(c), palette: c.palette, slots: c.slots,
  })),
];

/** A theme with a plain canvas, as `derive` or a consumer writes one. */
const plain = (canvas: { l: number; c: number; h: number }, ink: { l: number; c: number; h: number }, dark: boolean): CustomerTheme => ({
  palette: { ...defaultPalette, plainCanvas: canvas, plainInk: ink },
  slots: { ...defaultSlots, canvas: "plainCanvas", ink: "plainInk" },
  ...(dark && { base: "dark" as const }),
});

describe.each(shipped)("D194 market colours in $name", ({ theme, palette, slots }) => {
  it("carries the twelve tokens", () => {
    for (const name of [...DIRECTION_TOKENS, ...SIDE_TOKENS]) expect(theme[name], name).toBeDefined();
  });

  it("clears every pair and the ΔE floor in every preset", () => {
    for (const report of checkDirection(theme, palette, slots)) expect(describeDirection(report)).toEqual([]);
  });

  it("asks for no colour sRGB cannot hold, in any preset", () => {
    for (const preset of DIRECTION_PRESETS) {
      const under = { ...theme, ...directionPreset(theme, palette, slots, preset) };
      const names = [...DIRECTION_TOKENS, ...SIDE_TOKENS] as readonly string[];
      const warnings = gamutWarnings(resolve(under, palette, slots), under, palette, slots);
      expect(warnings.filter((w) => names.some((n) => w.includes(n)))).toEqual([]);
    }
  });

  it("draws charts as they were drawn: the marks are fgSuccess and fgDanger", () => {
    const r = resolve(theme, palette, slots);
    expect([r.dataUp!.hex, r.dataDown!.hex]).toEqual([r.fgSuccess!.hex, r.fgDanger!.hex]);
  });

  it("red-up is green-up exchanged", () => {
    const at = (preset: "green-up" | "red-up") =>
      resolve({ ...theme, ...directionPreset(theme, palette, slots, preset) }, palette, slots);
    const [green, red] = [at("green-up"), at("red-up")];
    for (const kind of ["data", "fg", "fillTint"]) {
      expect(red[`${kind}Up`]!.hex).toBe(green[`${kind}Down`]!.hex);
      expect(red[`${kind}Down`]!.hex).toBe(green[`${kind}Up`]!.hex);
      expect(red[`${kind}Up`]!.oklch.alpha).toBe(green[`${kind}Down`]!.oklch.alpha);
    }
  });
});

describe("D194 the pairs", () => {
  it("puts each ink on every tint, over every row surface and over a flash", () => {
    for (const fg of ["fgUp", "fgDown", "fgBuy", "fgSell", "fgPrimary"]) {
      expect(directionPairs.filter((p) => p.fg === fg && p.bg.startsWith("fillTint") && p.bg !== "fillTintAccent")).toHaveLength(24);
    }
  });
});

describe("D194 a custom theme", () => {
  const canvases = [
    ["white", { l: 1, c: 0, h: 0 }, { l: 0.2, c: 0, h: 0 }, false],
    ["cream", { l: 0.96, c: 0.02, h: 90 }, { l: 0.2, c: 0.02, h: 90 }, false],
    ["grey", { l: 0.93, c: 0.005, h: 260 }, { l: 0.2, c: 0.02, h: 260 }, false],
    ["black", { l: 0.95, c: 0, h: 0 }, { l: 0.13, c: 0, h: 0 }, true],
    ["navy", { l: 0.95, c: 0.01, h: 260 }, { l: 0.17, c: 0.03, h: 260 }, true],
  ] as const;
  it.each(canvases)("on %s is solved without a warning", (_n, canvas, ink, dark) => {
    const c = plain(canvas, ink, dark);
    for (const report of checkDirection(assembleCustomerTheme(c), c.palette, c.slots)) expect(describeDirection(report)).toEqual([]);
  });

  it("that sets fgSuccess keeps it for its market, as its charts had it", () => {
    const base = plain({ l: 1, c: 0, h: 0 }, { l: 0.2, c: 0, h: 0 }, false);
    const c = { ...base, overrides: { fgSuccess: token({ from: slot.success, l: set(0.4), c: set(0.08), h: set(200) }) } };
    const r = resolve(assembleCustomerTheme(c), c.palette, c.slots);
    expect(r.dataUp!.hex).toBe(r.fgSuccess!.hex);
  });

  it("that sets a tint from an ink has it exchanged with the rest in red-up, as the CSS has it", () => {
    const base = plain({ l: 1, c: 0, h: 0 }, { l: 0.2, c: 0, h: 0 }, false);
    const c = { ...base, overrides: { fillTintUp: token({ from: ref.fgUp, alpha: 0.12 }) } };
    const [green, red] = checkDirection(assembleCustomerTheme(c), c.palette, c.slots);
    expect(red!.resolved.fillTintDown!.hex).toBe(green!.resolved.fillTintUp!.hex);
  });

  it("whose green and red status colours are too close gets a pair that is not", () => {
    const base = plain({ l: 1, c: 0, h: 0 }, { l: 0.2, c: 0, h: 0 }, false);
    const close = (h: number) => token({ from: slot.success, l: set(0.45), c: set(0.05), h: set(h) });
    const c = { ...base, overrides: { fgSuccess: close(150), fgDanger: close(25) } };
    for (const report of checkDirection(assembleCustomerTheme(c), c.palette, c.slots)) expect(describeDirection(report)).toEqual([]);
  });

  it.each([
    ["light", "table-row-bg-selected", "#93c5fd"],
    ["dark", "table-row-bg-selected", "#1e40af"],
    ["dark", "table-row-bg-hover", "#52525b"],
  ] as const)("on %s that recolours %s still builds, with a warning", (scheme, key, value) => {
    const { warnings } = buildThemeCss("rows", { palette: defaultPalette, slots: defaultSlots, base: scheme, componentOverrides: { [key]: value } });
    expect(warnings.some((w) => w.includes(`--psi-table-up-fg on --psi-${key}`))).toBe(true);
  });

  it("that sets a market ink of the table itself, and too faint, is refused", () => {
    expect(() => buildThemeCss("faint", { palette: defaultPalette, slots: defaultSlots, componentOverrides: { "table-up-fg": "#a7f3d0" } })).toThrow(ThemeGateError);
  });

  it("that sets dataUp too low to read builds with a warning, where a shipped theme fails", () => {
    const base = plain({ l: 1, c: 0, h: 0 }, { l: 0.2, c: 0, h: 0 }, false);
    const c = { ...base, overrides: { dataUp: token({ from: slot.success, l: set(0.8), c: set(0.1) }) } };
    const { warnings } = buildThemeCss("pale", c);
    expect(warnings.some((w) => /market colours in "pale": dataUp on bgPrimary/.test(w))).toBe(true);
    expect(() => gateTheme("pale", assembleCustomerTheme(c), c.palette, c.slots)).toThrow(ThemeGateError);
  });
});

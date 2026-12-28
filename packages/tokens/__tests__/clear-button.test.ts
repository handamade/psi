import { formatHex, interpolate, wcagContrast } from "culori";
import { describe, expect, it } from "vitest";
import { compositeHex } from "../src/contrast-matrix.js";
import { resolve } from "../src/dsl/resolver.js";
import { CLEAR_BUTTON_STATES } from "../src/emit/clear-button.js";
import { SIDE_BUTTON_STATES } from "../src/components/button.js";
import { deriveTheme } from "../src/generate/derive.js";
import { CHROMA_WORDS } from "../src/generate/types.js";
import { defaultPalette, defaultSlots } from "../src/palettes/default.js";
import { buildThemeCss } from "../src/theme/index.js";
import { assembleCustomerTheme, customerThemes, mergeCustomerTheme } from "../src/themes/customers/index.js";
import { darkTheme } from "../src/themes/dark.js";
import { lightTheme } from "../src/themes/light.js";

const build = (componentOverrides: Record<string, string>) =>
  buildThemeCss("own", { palette: defaultPalette, slots: defaultSlots, componentOverrides }).css;
/** The value the theme writes for a token, or undefined. */
const written = (css: string, name: string) => new RegExp(`--psi-${name}: ([^;]+);`).exec(css)?.[1];
const tint = (variant: string, strength: number) => `oklch(from var(--psi-button-${variant}-fg) l c h / ${strength})`;

describe("a button whose ground a theme clears (D239)", () => {
  // The label of a strong button is made for its fill, so a theme sets it too.
  // Outline's hover label follows the accent one, and goes on lying on the fill.
  const LABEL: Record<string, Record<string, string>> = {
    accent: { "button-accent-fg": "var(--psi-fg-accent)", "button-outline-fg-hover": "var(--psi-fg-on-accent)" },
    danger: { "button-danger-fg": "var(--psi-fg-danger)" },
  };

  for (const variant of ["accent", "accent-subtle", "neutral", "neutral-subtle", "danger", "danger-subtle", "buy", "sell"]) {
    it(`${variant}: gets its label's colour under the pointer and pressed`, () => {
      const css = build({
        [`button-${variant}-bg`]: "var(--psi-transparent)",
        ...LABEL[variant],
      });
      expect(written(css, `button-${variant}-bg-hover`)).toBe(tint(variant, 0.08));
      expect(written(css, `button-${variant}-bg-active`)).toBe(tint(variant, 0.11));
    });
  }

  it("knows a clear ground however it is written", () => {
    for (const clear of ["transparent", "#0000", "rgb(0 0 0 / 0)", "oklch(0.5 0.1 250 / 0)", "var(--psi-button-ghost-bg)"]) {
      expect(written(build({ "button-neutral-bg": clear }), "button-neutral-bg-hover"), clear).toBe(tint("neutral", 0.08));
    }
  });

  it("writes nothing for a ground that is there, however faint, nor for another variant", () => {
    expect(build({ "button-neutral-bg": "rgb(0 0 0 / 0.02)" })).not.toContain("--psi-button-neutral-bg-hover");
    expect(build({ "button-neutral-bg": "var(--psi-fill-neutral1)" })).not.toContain("--psi-button-neutral-bg-hover");
    expect(build({ "card-radius": "4px" })).not.toContain("--psi-button-");
    expect(build({ "button-neutral-bg": "transparent" })).not.toContain("--psi-button-neutral-subtle");
  });

  it("leaves ghost and outline alone: they have grounds of their own", () => {
    const css = build({ "button-ghost-bg": "transparent", "button-outline-bg": "transparent" });
    expect(css).not.toMatch(/--psi-button-(ghost|outline)-bg-(hover|active)/);
  });

  it("keeps what the theme sets itself", () => {
    const own = build({ "button-neutral-bg": "transparent", "button-neutral-bg-hover": "var(--psi-fill-neutral2)" });
    expect(written(own, "button-neutral-bg-hover")).toBe("var(--psi-fill-neutral2)");
    expect(written(own, "button-neutral-bg-active")).toBe(tint("neutral", 0.11));
  });

  it("presses with nothing what the theme hovers with nothing", () => {
    // The subtle ones have a fixed strength, so left alone they would press black.
    for (const variant of ["neutral", "accent-subtle", "danger-subtle"]) {
      const css = build({ [`button-${variant}-bg`]: "transparent", [`button-${variant}-bg-hover`]: "transparent" });
      expect(written(css, `button-${variant}-bg-hover`)).toBe("transparent");
      expect(written(css, `button-${variant}-bg-active`), variant).toBe("var(--psi-transparent)");
    }
  });
});

describe("the label on that ground, measured (D239)", () => {
  const psi = [
    ["light", lightTheme, defaultPalette, defaultSlots],
    ["dark", darkTheme, defaultPalette, defaultSlots],
    ...Object.entries(customerThemes).map(([n, c]) => [n, assembleCustomerTheme(c), c.palette, c.slots] as const),
  ] as const;
  const derived = [0, 60, 120, 180, 240, 300].flatMap((hue) => CHROMA_WORDS.flatMap((chroma) => {
    const pair = deriveTheme({ hue, chroma, mode: "light", radius: 8, name: "b" });
    return [pair.light, pair.dark].map(({ mode, customerTheme: c }) =>
      [`${hue} ${chroma} ${mode}`, mergeCustomerTheme(c), c.palette, c.slots] as const);
  }));
  const PAGE = [["bgPrimary"], ["bgSecondary"]];
  const ROWS = [...PAGE, ["fillNeutral3"], ["fillTintAccent", "bgSecondary"]];
  const same = { hover: 1, active: 1 };
  const side = { hover: SIDE_BUTTON_STATES.hover.ink, active: SIDE_BUTTON_STATES.active.ink };
  /** A label's ink, and how much of it the label has left in each state. */
  const LABELS: [string, Record<keyof typeof CLEAR_BUTTON_STATES, number>][] = [
    ["fgPrimary", same], ["fgAccent", same], ["fgDanger", same],
    ["fgAccentOnTint", { hover: 0.85, active: 0.7 }], ["fgDanger", { hover: 0.7, active: 0.55 }],
    ["fgBuy", side], ["fgSell", side],
  ];

  for (const [name, theme, palette, slots] of [...psi, ...derived]) {
    // A made theme holds its accent and danger text on the page and a Panel only.
    const surfaces = psi.some(([n]) => n === name) ? ROWS : PAGE;
    it(`${name}: reads at 4.5:1`, () => {
      const r = resolve(theme, palette, slots);
      for (const over of surfaces) {
        const ground = over.toReversed().map((n) => r[n]!).reduce((below, t) => compositeHex(t.hex, t.oklch.alpha ?? 1, below), "#ffffff");
        for (const [ink, left] of LABELS) {
          for (const state of ["hover", "active"] as const) {
            const label = formatHex(interpolate([r.fgPrimary!.hex, r[ink]!.hex], "oklab")(left[state]))!;
            const drawn = compositeHex(r[ink]!.hex, CLEAR_BUTTON_STATES[state], ground);
            expect(wcagContrast(label, drawn), `${ink} ${state} on ${over[0]}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    });
  }
});

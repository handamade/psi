import { clampChroma } from "culori";
import { scale, set, slot, token } from "../dsl/builders.js";
import type { ResolvedTheme } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";
import { darkTheme } from "../themes/dark.js";
import type { BrandAnchors } from "./types.js";

/**
 * What a theme made from a brand's own colours draws otherwise than Psi's formulas do (D236). They count on a
 * page that has the accent's hue, or almost none. A brand's own paper and ink have hues of their own.
 */

type Mode = "light" | "dark";

/** The chroma sRGB holds at a lightness and hue, at most `most`, rounded down so that no build has to clamp it (D39). */
const held = (l: number, h: number, most: number): number =>
  Math.floor((clampChroma({ mode: "oklch", l, c: most, h }, "oklch")?.c ?? 0) * 10_000) / 10_000;

// ── Tints ─────────────────────────────────────────────────────────

/** Psi's tint is 12 to 15% of a text colour, so most of what is seen is the page's own hue. Over a page of the
 * opposite hue the two cancel out: orange over pale blue had chroma 0.002, a grey. This one is a pale colour of
 * its own at 65%: enough to leave the page too little to cancel it, and little enough to show on another tint. At
 * 50% of a stronger one, the label of a hovered sell button in a selected row no longer reads. */
const TINT = { light: { l: 0.85, c: 0.115 }, dark: { l: 0.34, c: 0.11 } } as const;
const TINT_ALPHA = 0.65;
const TINT_PRESSED = { hover: 0.85, active: 1 } as const;

function tints(palette: Palette, slots: SlotMap, mode: Mode): ThemeDef {
  const { l, c } = TINT[mode];
  return Object.fromEntries((["accent", "success", "warning", "danger"] as const).map((name) => {
    const anchor = palette[slots[name]]!;
    const def = token({ from: slot[name], l: set(l), c: set(held(l, anchor.h, Math.min(anchor.c, c))), alpha: TINT_ALPHA });
    return [`fillTint${name[0]!.toUpperCase()}${name.slice(1)}`, def];
  }));
}

/** The parts that draw a tint at a strength of their own, chosen for 12 to 15%. The chip and the card stay formulas
 * of the theme's own tint, and a pressed chip is that tint, on which its label is held. The buttons' four are
 * colours, because the build warns of a formula there. It checks neither: their labels are mixes, which the tests
 * measure. */
export function tintParts(resolved: ResolvedTheme, paint: (hex: string, alpha: number) => string): Record<string, string> {
  const share = (token: string, of: number) => `oklch(from var(--psi-${token}) l c h / calc(alpha * ${of}))`;
  return {
    ...Object.fromEntries((["accent", "danger"] as const).flatMap((name) => {
      const { hex } = resolved[name === "accent" ? "fillTintAccent" : "fillTintDanger"]!;
      return [
        [`button-${name}-subtle-bg-hover`, paint(hex, TINT_PRESSED.hover)],
        [`button-${name}-subtle-bg-active`, paint(hex, TINT_PRESSED.active)],
      ];
    })),
    "chip-selected-bg": share("chip-selected-bg-active", 0.85),
    "chip-selected-bg-hover": share("chip-selected-bg-active", 0.93),
    "card-selected-bg": share("fill-tint-accent", 0.7),
  };
}

// ── The dark grounds ──────────────────────────────────────────────

/** Psi's dark page is 0.15 light and keeps half of the ink's chroma: near black for any ink. With an ink of the
 * brand's own it is 0.19, what lies on it is 0.03 lighter than Psi's, and all keep more of the ink. Not lighter:
 * from 0.032 up, the market's green and red have to be so pale that they are hard to tell apart (D194). */
const PAGE = 0.19;
const LIFT = 0.03;
const GROUNDS = { bgPrimary: 0.8, bgSecondary: 0.9, fillNeutral1: 0.85, fillNeutral2: 0.9, fillNeutral3: 1, fillNeutral4: 1.05, fillNeutral5: 1.1, fillNeutral6: 1.2 };
/** The lines too: in the text colour they were the paper's, and grey. A little lighter than
 * the text, so that a box to check still reads 3:1 in a selected row. */
const LINES = ["borderFaint", "borderNeutral", "borderStrong", "borderControl", "borderControlHover", "fillControlHover"] as const;
const LINE = { l: 0.95, c: 0.7 };

const groundL = (name: string): number => {
  if (name === "bgPrimary") return PAGE;
  const op = darkTheme[name]!.l!;
  return Number((op.value + LIFT).toFixed(3));
};

/** The chroma of a dark ink, so that every surface made from it stays in sRGB. */
export function darkInkChroma(ink: { c: number; h: number }): number {
  return Math.min(ink.c, ...Object.entries(GROUNDS).map(([name, share]) => Math.floor((held(groundL(name), ink.h, 0.2) / share) * 10_000) / 10_000));
}

function darkGrounds(ink: { c: number; h: number }): ThemeDef {
  // A limit of their own: so light a line holds less chroma, and must not take it from the page.
  const line = held(LINE.l, ink.h, ink.c * LINE.c);
  return {
    ...Object.fromEntries(Object.entries(GROUNDS).map(([name, share]) => [name, token({ from: slot.ink, l: set(groundL(name)), c: scale(share) })])),
    ...Object.fromEntries(LINES.map((name) => [name, token({ from: slot.ink, l: set(LINE.l), c: set(line), alpha: darkTheme[name]!.alpha! })])),
  };
}

/** The formulas a member takes in place of Psi's. None for a brand that brings no colour. */
export function ownColorFormulas(anchors: BrandAnchors | undefined, palette: Palette, slots: SlotMap, mode: Mode): ThemeDef {
  if (!anchors || !Object.values(anchors).some(Boolean)) return {};
  return { ...tints(palette, slots, mode), ...(mode === "dark" && anchors.ink ? darkGrounds(palette[slots.ink]!) : {}) };
}

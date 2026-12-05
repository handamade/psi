import acme from "@handamade/psi-tokens/resolved/acme.json";
import dark from "@handamade/psi-tokens/resolved/dark.json";
import ember from "@handamade/psi-tokens/resolved/ember.json";
import light from "@handamade/psi-tokens/resolved/light.json";
import type { Row, SurfaceChoice, ThemeName } from "../state/types.js";

export interface ResolvedToken {
  name: string;
  oklch: { l: number; c: number; h?: number; alpha?: number };
  hex: string;
  formula: string;
  scopes: string[];
}
export interface ThemeData { scheme: "light" | "dark"; tokens: Record<string, ResolvedToken> }

const load = (json: { colorScheme: string; tokens: unknown }): ThemeData => ({
  scheme: json.colorScheme === "dark" ? "dark" : "light",
  tokens: json.tokens as Record<string, ResolvedToken>,
});

export const THEMES: Record<ThemeName, ThemeData> = {
  light: load(light),
  dark: load(dark),
  ember: load(ember),
  acme: load(acme),
};

export function token(theme: ThemeName, name: string): ResolvedToken {
  const t = THEMES[theme].tokens[name];
  if (!t) throw new Error(`colour lab: ${theme} has no token ${name}`);
  return t;
}

export function direction(theme: ThemeName): "darker" | "lighter" {
  return THEMES[theme].scheme === "dark" ? "lighter" : "darker";
}

/** The surfaces a solve must clear. "chart" is the page and a card, as the D162 gate measures. */
export function surfaceHexes(theme: ThemeName, surface: SurfaceChoice): string[] {
  return surface === "chart"
    ? [token(theme, "bgPrimary").hex, token(theme, "bgSecondary").hex]
    : [token(theme, surface).hex];
}

/** The theme's slot rows: neutral (fgPrimary, fixed chroma) then the four slot fills. */
export function slotRows(theme: ThemeName): Row[] {
  const fg = token(theme, "fgPrimary").oklch;
  const row = (name: string, tokenName: string): Row => ({
    id: `slot-${name}`, name, h: token(theme, tokenName).oklch.h ?? 0, slot: true,
  });
  return [
    { id: "slot-neutral", name: "neutral", h: fg.h ?? 0, fixedC: fg.c, slot: true },
    row("accent", "fillAccent"),
    row("success", "fillSuccess"),
    row("warning", "fillWarning"),
    row("danger", "fillDanger"),
  ];
}

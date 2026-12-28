import { differenceCiede2000 } from "culori";
import type { Palette, SlotMap, ThemeDef } from "./dsl/types.js";
import { applyOp, type ResolvedTheme } from "./dsl/resolver.js";
import type { ThemeWarning } from "./theme/warnings.js";

const dE = differenceCiede2000();

/** Warn when sRGB clamping moved a resolved value by ΔE2000 > 2 (D19). */
export function gamutWarnings(
  resolved: ResolvedTheme,
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
): string[] {
  return gamutDetails(resolved, theme, palette, slots).map((d) => d.message);
}

/** A theme's colours as they are written, before sRGB holds them. */
export function unclamped(theme: ThemeDef, palette: Palette, slots: SlotMap): (name: string) => { l: number; c: number; h: number } {
  const raw = new Map<string, { l: number; c: number; h: number }>();

  // Recomputes pre-clamp OKLCH values by replaying token operations WITHOUT sRGB clamping.
  // Unlike the resolver (which clamps at each step), this intentionally propagates unclamped values
  // through ref chains so the warning reflects cumulative drift from authored intent. Do not "fix" this
  // to match the resolver's clamping behavior — the unclamped result is required to diagnose palette issues.
  function rawOf(name: string): { l: number; c: number; h: number } {
    const hit = raw.get(name);
    if (hit) return hit;
    const def = theme[name]!;
    const base =
      def.from.type === "slot"
        ? palette[slots[def.from.name as keyof SlotMap]]!
        : rawOf(def.from.name);
    const val = {
      l: applyOp(base.l, def.l),
      c: applyOp(base.c, def.c),
      h: applyOp(base.h, def.h),
    };
    raw.set(name, val);
    return val;
  }
  return rawOf;
}

/** The same with its parts (D219). */
export function gamutDetails(
  resolved: ResolvedTheme,
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
): Extract<ThemeWarning, { code: "gamut" }>[] {
  const warnings: Extract<ThemeWarning, { code: "gamut" }>[] = [];
  const rawOf = unclamped(theme, palette, slots);

  for (const name of Object.keys(theme)) {
    const pre = { mode: "oklch" as const, ...rawOf(name) };
    const post = { mode: "oklch" as const, ...resolved[name]!.oklch };
    const d = dE(pre, post);
    if (d > 2)
      warnings.push({
        code: "gamut",
        token: name,
        deltaE: Number(d.toFixed(1)),
        hex: resolved[name]!.hex,
        message: `${name}: clamped ΔE ${d.toFixed(1)} (${JSON.stringify(rawOf(name))} → hex ${resolved[name]!.hex}) — adjust the palette anchor`,
      });
  }
  return warnings;
}

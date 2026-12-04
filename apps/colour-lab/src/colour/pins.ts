import { contrastOf } from "@handamade/psi-tokens/generate";
import { THEMES } from "../data/themes.js";
import type { Row, ThemeName } from "../state/types.js";

export interface Pin { token: string; rowId: string; contrast: number }

const NEUTRAL_AT_OR_BELOW = 0.03; // fgPrimary is exactly 0.03
const HUE_WINDOW = 10;
const MIN_RATIO = 1.1;
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** Opaque text and surface tokens, on the row whose hue they share (D163 §4). */
export function tokenPins(theme: ThemeName, rows: Row[], surfaces: string[]): Pin[] {
  const neutral = rows.find((r) => r.fixedC !== undefined);
  const coloured = rows.filter((r) => r.fixedC === undefined);
  const pins: Pin[] = [];
  for (const t of Object.values(THEMES[theme].tokens)) {
    if (t.oklch.alpha !== undefined) continue;
    if (!t.scopes.includes("text") && !t.scopes.includes("surface")) continue;
    const contrast = Math.min(...surfaces.map((s) => contrastOf(t.hex, s)));
    if (contrast < MIN_RATIO) continue;
    let row: Row | undefined;
    if (t.oklch.c <= NEUTRAL_AT_OR_BELOW || t.oklch.h === undefined) row = neutral;
    else {
      const best = coloured
        .map((r) => ({ r, gap: hueGap(r.h, t.oklch.h!) }))
        .sort((a, b) => a.gap - b.gap)[0];
      if (best && best.gap <= HUE_WINDOW) row = best.r;
    }
    if (row) pins.push({ token: t.name, rowId: row.id, contrast });
  }
  return pins;
}

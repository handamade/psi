// D215: the label of a danger-subtle button in a theme whose danger text does
// not read on its own tint.
import { checkContrast, dangerButtonPairs } from "../contrast-matrix.js";
import { resolve } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";

export const DANGER_LABEL = "button-danger-subtle-fg";
/** The ink a subtle danger Tag has on the same tint, solved for each theme over
 * the same surfaces (D173). */
export const DANGER_LABEL_INK = "var(--psi-fg-danger-on-tint)";

/** What a theme writes so that the label reads, or nothing. `fgDanger` is made
 * to clear 4.5:1 on the page, a Panel and an alert; on a selected row it read
 * 3.59 at the lowest. A theme that sets the label or its background keeps its
 * own. */
export function dangerLabelOverride(
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  overrides: Readonly<Record<string, string>> = {},
): Record<string, string> {
  if (DANGER_LABEL in overrides || "button-danger-subtle-bg" in overrides) return {};
  // A definition without these has no such button to write for.
  const needed = ["bgPrimary", "fgDangerOnTint", ...dangerButtonPairs.flatMap((p) => [p.fg, p.bg, ...(p.over ?? [])])];
  if (needed.some((name) => !(name in theme))) return {};
  const reads = checkContrast(resolve(theme, palette, slots), dangerButtonPairs).every((r) => r.pass);
  return reads ? {} : { [DANGER_LABEL]: DANGER_LABEL_INK };
}

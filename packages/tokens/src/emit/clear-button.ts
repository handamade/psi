// D239: the hovered and pressed grounds of a button whose ground a theme clears.
import { componentColours } from "../component-text.js";
import { BUTTON_VARIANTS } from "../components/button.js";
import { componentVars } from "../components/registry.js";
import { resolve } from "../dsl/resolver.js";
import type { Palette, SlotMap, ThemeDef } from "../dsl/types.js";

/** How much of the label's own colour such a ground has. Measured: at 12%
 * pressed, accent text on a selected row reads 4.47 in Psi's light theme. */
export const CLEAR_BUTTON_STATES = { hover: 0.08, active: 0.11 } as const;

/** These rest on a clear ground anyway, and have grounds of their own. */
const CLEAR_BY_DESIGN: readonly string[] = ["ghost", "outline"];
const VARIANTS = BUTTON_VARIANTS.filter((variant) => !CLEAR_BY_DESIGN.includes(variant));

/** What a theme writes for each button whose ground it clears, or nothing. Both
 * grounds are worked out from the one at rest, and a shade of nothing is
 * nothing, or black where the strength is fixed. The label's colour is the one
 * thing such a button has left, and it reads on a little of itself. A ground the
 * theme sets stays, and one that it hovers with nothing presses with nothing. */
export function clearButtonOverrides(
  theme: ThemeDef,
  palette: Palette,
  slots: SlotMap,
  overrides: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const set = VARIANTS.filter((variant) => `button-${variant}-bg` in overrides);
  if (set.length === 0) return {};
  const { colourOf } = componentColours(resolve(theme, palette, slots), componentVars, overrides);
  const isClear = (name: string) => name in overrides && colourOf(name)?.alpha === 0;
  const grounds: Record<string, string> = {};
  for (const variant of set.filter((v) => isClear(`button-${v}-bg`))) {
    const still = isClear(`button-${variant}-bg-hover`);
    for (const [state, strength] of Object.entries(CLEAR_BUTTON_STATES)) {
      const name = `button-${variant}-bg-${state}`;
      if (name in overrides) continue;
      grounds[name] = still ? "var(--psi-transparent)" : `oklch(from var(--psi-button-${variant}-fg) l c h / ${strength})`;
    }
  }
  return grounds;
}

import { token, set, delta, cap, slot, ref } from "../dsl/builders.js";
import type { ThemeDef } from "../dsl/types.js";
import { directionTokens } from "../direction.js";
import { withChartSeries } from "../generate/chart-series.js";
import { withGradients } from "../gradients.js";
import { defaultPalette, defaultSlots } from "../palettes/default.js";

const lightBase: ThemeDef = {
  bgPrimary: token({ from: slot.canvas, scopes: ["surface"] }),
  bgSecondary: token({ from: slot.canvas, l: delta(+0.03), scopes: ["surface"] }),

  fgPrimary: token({ from: slot.ink, l: set(0.3), c: set(0.03), scopes: ["text"] }),
  /** D197: 72%, the least that clears 4.5 on the three status tints, where a
   * Field's hint or a caption sits inside an InlineAlert; 70% read 4.34. */
  fgSecondary: token({ from: ref.fgPrimary, alpha: 0.72, scopes: ["text"] }),
  /** For decorative marks only, never text: no gate holds it (D175). In light
   * it does not reach the 3:1 a meaningful icon needs either. */
  fgTertiary: token({ from: ref.fgPrimary, alpha: 0.5, scopes: ["text"] }),
  fgQuaternary: token({ from: ref.fgPrimary, alpha: 0.3, scopes: ["text"] }),
  fgPrimaryInverted: token({ from: slot.canvas, scopes: ["text"] }),
  fgStaticWhite: token({ from: slot.canvas, l: set(1.0), c: set(0), scopes: ["text"] }),
  fgStaticBlack: token({ from: slot.ink, l: set(0.25), c: cap(0.03), scopes: ["text"] }),

  /** Label ink on fillAccent (D37). Brands whose accent can't carry white
   * (e.g. ember #ff7847, white = 2.62:1) override this instead of mangling
   * their anchor. */
  fgOnAccent: token({ from: ref.fgStaticWhite, scopes: ["text"] }),

  fgAccent: token({ from: slot.accent, l: set(0.48), c: cap(0.23), scopes: ["text"] }),
  // D39: status-fg caps lowered to each hue's in-gamut max at l 0.48 — the
  // values these tokens were already clamping to, so rendered hex is unchanged.
  // text + border on all three status foregrounds: fgDanger for Input's error
  // border (D46), fgSuccess and fgWarning for InlineAlert's (D86).
  fgSuccess: token({ from: slot.success, l: set(0.48), c: cap(0.1187), scopes: ["text", "border"] }),
  fgWarning: token({ from: slot.warning, l: set(0.48), c: cap(0.1013), scopes: ["text", "border"] }),
  fgDanger: token({ from: slot.danger, l: set(0.48), c: cap(0.1946), scopes: ["text", "border"] }),
  /** D173: a status label on its own tint (StatusTag, a subtle Tag). fg{Status}
   * reads 4.13 on a selected table row, so this is a step darker: the lightest
   * step that clears 4.5 over the page and every row, in every derivable theme.
   * Caps are each hue's in-gamut max at 0.45, as D39 set them at 0.48. */
  fgSuccessOnTint: token({ from: slot.success, l: set(0.45), c: cap(0.1112), scopes: ["text"] }),
  fgWarningOnTint: token({ from: slot.warning, l: set(0.45), c: cap(0.0949), scopes: ["text"] }),
  fgDangerOnTint: token({ from: slot.danger, l: set(0.45), c: cap(0.1824), scopes: ["text"] }),
  /** D197: the accent label of a subtle Tag, held over the same rows. fgAccent
   * reads 4.47 on a selected one, and one hundredth darker is enough. */
  fgAccentOnTint: token({ from: slot.accent, l: set(0.47), c: cap(0.1917), scopes: ["text"] }),

  // D194: up, down, buy and sell (src/direction.ts).
  ...directionTokens("light"),

  fillNeutral1: token({ from: slot.canvas, l: delta(+0.016), c: delta(-0.001), scopes: ["surface"] }),
  fillNeutral2: token({ from: slot.canvas, scopes: ["surface"] }),
  fillNeutral3: token({ from: slot.canvas, l: delta(-0.017), c: delta(+0.001), scopes: ["surface"] }),
  fillNeutral4: token({ from: slot.canvas, l: delta(-0.034), c: delta(+0.002), scopes: ["surface"] }),
  fillNeutral5: token({ from: slot.canvas, l: delta(-0.032), c: delta(+0.003), scopes: ["surface"] }),
  fillNeutral6: token({ from: slot.canvas, l: delta(-0.048), c: delta(+0.004), scopes: ["surface"] }),

  fillAccent: token({ from: slot.accent, scopes: ["surface", "border"] }),
  // D39: capped at the formula, not the emerald anchor — dark fgSuccess reads
  // the same anchor at a different lightness where it IS in-gamut (see
  // default.ts comment on emerald).
  fillSuccess: token({ from: slot.success, c: cap(0.1285), scopes: ["surface"] }),
  fillWarning: token({ from: slot.warning, scopes: ["surface"] }),
  fillDanger: token({ from: slot.danger, scopes: ["surface"] }),

  fillTintAccent: token({ from: ref.fgAccent, alpha: 0.12, scopes: ["surface"] }),
  fillTintSuccess: token({ from: ref.fgSuccess, alpha: 0.12, scopes: ["surface"] }),
  fillTintWarning: token({ from: ref.fgWarning, alpha: 0.12, scopes: ["surface"] }),
  fillTintDanger: token({ from: ref.fgDanger, alpha: 0.12, scopes: ["surface"] }),
  /** D197: the background of a subtle neutral Tag and StatusTag. A tint, not a
   * step of the grey ramp: every step is the colour of one row or another, and
   * a tint shows on all of them (tintSeparationPairs). */
  fillTintNeutral: token({ from: ref.fgPrimary, alpha: 0.06, scopes: ["surface"] }),
  /** D207: the background of a solid neutral Tag and StatusTag, twice the subtle
   * one's. `fillNeutral3` was a hovered row's own colour. */
  fillTintNeutralStrong: token({ from: ref.fgPrimary, alpha: 0.12, scopes: ["surface"] }),

  /** D46: the static-white SURFACE (switch thumb) — pure ref, byte-identical
   * with fgStaticWhite; scoped for what it is. */
  fillStaticWhite: token({ from: ref.fgStaticWhite, scopes: ["surface"] }),
  /** D122: the fill that alone identifies an unchecked control (the Switch
   * track), the surface twin of borderControl. A ref, so the unchecked track
   * and the unchecked checkbox outline are always the same ink, and WCAG
   * 1.4.11 asks 3:1 for it against its surface and for the white thumb on it
   * (`nonTextPairs`). fillNeutral4 measured 1.10-1.27. */
  fillControl: token({ from: ref.borderControl, scopes: ["surface"] }),
  /** D122: the unchecked Switch track on hover, a step beyond fillControl,
   * gated the same way. */
  fillControlHover: token({ from: ref.fgPrimary, alpha: 0.75, scopes: ["surface"] }),

  borderFaint: token({ from: ref.fgPrimary, alpha: 0.08, scopes: ["border"] }),
  borderNeutral: token({ from: ref.fgPrimary, alpha: 0.15, scopes: ["border"] }),
  borderStrong: token({ from: ref.fgPrimary, alpha: 0.3, scopes: ["border"] }),
  /** D106: the outline that alone identifies an unchecked checkbox or radio,
   * so WCAG 1.4.11 asks 3:1 for it (`nonTextPairs`). borderNeutral measured
   * 1.32-1.48. Alpha chosen by sweep over every derivable theme. */
  borderControl: token({ from: ref.fgPrimary, alpha: 0.55, scopes: ["border"] }),
  /** D120: the field border on hover. Fields rest on borderControl, so hover
   * must be a step darker and still clear 3:1 (`nonTextPairs`); borderStrong
   * (0.3) would make hover lighter than rest. */
  borderControlHover: token({ from: ref.fgPrimary, alpha: 0.75, scopes: ["border"] }),
  borderFocus: token({ from: ref.fgAccent, scopes: ["border"] }),

  // Scrims (D32): page-canvas surfaces at alpha — never text pairs, so they
  // carry no AA gate entries.
  scrimSoft: token({ from: ref.bgPrimary, alpha: 0.25, scopes: ["surface"] }),
  scrimMedium: token({ from: ref.bgPrimary, alpha: 0.35, scopes: ["surface"] }),
  scrimHeavy: token({ from: ref.bgPrimary, alpha: 0.82, scopes: ["surface"] }),

  // Shadows (D161): a near-black at the canvas's hue, and the lit edge. Never
  // text pairs, so they carry no AA gate entries, as the scrims do not.
  shadowKey: token({ from: ref.bgPrimary, l: set(0.15), c: cap(0.02), alpha: 0.1, scopes: ["shadow"] }),
  shadowAmbient: token({ from: ref.bgPrimary, l: set(0.15), c: cap(0.02), alpha: 0.14, scopes: ["shadow"] }),
  shadowHighlight: token({ from: ref.bgPrimary, alpha: 0.6, scopes: ["shadow"] }),

  /** D46: the deliberate inversion pair (tooltip). Pure refs — always
   * byte-identical with fgPrimary/bgPrimary in every theme — but scoped
   * for what they ARE: an inverted surface and the label on it. */
  bgInverted: token({ from: ref.fgPrimary, scopes: ["surface"] }),
  fgOnInverted: token({ from: ref.bgPrimary, scopes: ["text"] }),
};

/** D162: the base plus six chart series solved from its own surfaces. D234: and
 * three gradients solved from its accent and page. */
export const lightTheme: ThemeDef = withGradients(
  withChartSeries(lightBase, defaultPalette, defaultSlots, "light"), {}, defaultPalette, defaultSlots, "light");

import { DIRECTION_PRESETS, DIRECTION_TOKENS, type DirectionReport } from "../src/direction.js";
import type { ResolvedTheme } from "../src/dsl/resolver.js";
import { describeGradients } from "../src/gradients.js";
import type { ColorScheme } from "../src/dsl/types.js";
import { spacingScale } from "../src/scales/spacing.js";
import { sizeScale } from "../src/scales/sizes.js";
import { radiusScale } from "../src/scales/radius.js";
import { typographyCombos, comboName, WEIGHT_VALUES, displayCombos, displayName } from "../src/scales/typography.js";
import { durationScale, easings, motionPresets, pressGive, springFallback, springs } from "../src/scales/motion.js";
import { breakpoints, container, zIndex } from "../src/scales/layout.js";
import { borderWidth } from "../src/scales/border.js";
import { disabledOpacity } from "../src/scales/disabled.js";
import { focusRing } from "../src/scales/focus-ring.js";
import { lightDirection, elevationLevels } from "../src/scales/elevation.js";
import { SCALE_SCOPES } from "../src/scopes.js";

/**
 * Emit a JSON string containing the resolved theme tokens.
 * Used for Figma/docs and other tooling that needs static color values.
 */
export function emitResolvedJSON(
  themeName: string,
  resolved: ResolvedTheme,
  colorScheme: ColorScheme,
  /** D194 — the theme under each direction preset, from its gate. */
  direction: readonly DirectionReport[] = [],
): string {
  return JSON.stringify(
    {
      theme: themeName,
      // D116 — the scheme the theme's CSS declares, so a reader of this file
      // can tell a dark theme from a light one without parsing CSS.
      colorScheme,
      tokens: resolved,
      // D194: the six colours each `data-psi-direction` value sets. `tokens`
      // holds the default's.
      ...(direction.length > 0 && {
        direction: {
          default: DIRECTION_PRESETS[0],
          presets: Object.fromEntries(direction.map((d) => [
            d.preset, Object.fromEntries(DIRECTION_TOKENS.map((name) => [name, d.resolved[name]])),
          ])),
        },
      }),
      // D234: `stops` is the mix worked out, and `contrast` each text at its
      // worst point.
      ...describeGradients(resolved),
      scales: {
        space: [...spacingScale],
        size: [...sizeScale],
        radius: [...radiusScale],
        motion: {
          durations: [...durationScale],
          easings,
          // D229 — what a spring easing is worked out from, and its stand-in where
          // the browser has no linear().
          springs: Object.fromEntries(Object.entries(springs).map(([name, s]) => [name, { ...s, fallback: springFallback }])),
          // D141 — named pairs of the two scales above.
          presets: Object.fromEntries(Object.entries(motionPresets).map(([name, p]) => [name, {
            ...p,
            durationToken: `--psi-motion-${name}-duration`,
            easeToken: `--psi-motion-${name}-ease`,
          }])),
          // D229 — px a side.
          pressGive,
        },
        layout: { breakpoints, container, zIndex },
        focusRing,
        borderWidth,
        disabledOpacity,
        // D161 — the light's default direction and each level's layers.
        elevation: { light: lightDirection, levels: elevationLevels },
        scopes: SCALE_SCOPES,
      },
      typography: typographyCombos.map((c) => ({
        name: comboName(c),
        ...c,
        cssWeight: WEIGHT_VALUES[c.weight],
      })),
      display: displayCombos.map((d) => ({ name: displayName(d), ...d, cssWeight: WEIGHT_VALUES[d.weight] })),
    },
    null,
    2,
  ) + "\n";
}

import type { ResolvedTheme } from "../src/dsl/resolver.js";
import { camelToKebab } from "./emit-css.js";
import { spacingScale } from "../src/scales/spacing.js";
import { sizeScale } from "../src/scales/sizes.js";
import { radiusScale } from "../src/scales/radius.js";
import { typographyCombos, comboName, WEIGHT_VALUES, displayCombos, displayName } from "../src/scales/typography.js";
import { durationScale, easings, motionPresets, pressGive } from "../src/scales/motion.js";
import { breakpoints, container } from "../src/scales/layout.js";
import { borderWidth } from "../src/scales/border.js";
import { disabledOpacity } from "../src/scales/disabled.js";
import { focusRing } from "../src/scales/focus-ring.js";
import { lightDirection, elevationLevels } from "../src/scales/elevation.js";
import { SCALE_SCOPES } from "../src/scopes.js";
import { GRADIENTS, GRADIENT_NAMES, gradientStops, hasGradients } from "../src/gradients.js";

const GROUPS = ["bg", "fg", "fill", "border", "scrim", "shadow", "data", "gradient"] as const;

export function emitDTCG(themeName: string, resolved: ResolvedTheme): string {
  const color: Record<string, Record<string, unknown>> = {};
  for (const t of Object.values(resolved)) {
    const kebab = camelToKebab(t.name);
    const group = GROUPS.find((g) => kebab.startsWith(`${g}-`)) ?? "misc";
    const key = group === "misc" ? kebab : kebab.slice(group.length + 1);
    (color[group] ??= {})[key] = {
      $type: "color",
      $value: t.oklch.alpha !== undefined
        ? `${t.hex}${Math.round(t.oklch.alpha * 255).toString(16).padStart(2, "0")}`
        : t.hex,
      $description: t.formula,
      ...(t.scopes !== undefined ? { $extensions: { psi: { scopes: t.scopes } } } : {}),
    };
  }
  const dim = (px: number) => ({ $type: "dimension", $value: px === 0 ? "0" : `${px / 16}rem` });
  return JSON.stringify({
    $description: `DS tokens, theme "${themeName}". Generated — do not edit.`,
    color,
    dimension: {
      space: {
        ...Object.fromEntries(spacingScale.map((px) => [String(px), dim(px)])),
        $extensions: { psi: { scopes: SCALE_SCOPES.space } },
      },
      size: Object.fromEntries(sizeScale.map((px) => [String(px), dim(px)])),
      // 0 keeps its unit, as in the CSS (D189).
      radius: Object.fromEntries(radiusScale.map((px) => [String(px), px === 0 ? { $type: "dimension", $value: "0px" } : dim(px)])),
      breakpoint: Object.fromEntries(Object.entries(breakpoints).map(([k, v]) => [k, { $type: "dimension", $value: `${v}px` }])),
      container: { max: dim(container.max), gutter: dim(container.gutter), gutterNarrow: dim(container.gutterNarrow) },
      // px, not rem (D82) — see scales/focus-ring.ts.
      focusRing: Object.fromEntries(
        Object.entries(focusRing).map(([k, px]) => [k, { $type: "dimension", $value: `${px}px` }]),
      ),
      // px, not rem (D157) — see scales/border.ts.
      borderWidth: { $type: "dimension", $value: `${borderWidth}px` },
      // D229 — see scales/motion.ts.
      pressGive: { $type: "dimension", $value: `${pressGive}px` },
    },
    // D215 — see scales/disabled.ts.
    opacity: { disabled: { $type: "number", $value: disabledOpacity } },
    // D161 — each level at the default light; offsets are the direction
    // times the layer's length, as in the CSS.
    shadow: Object.fromEntries(Object.entries(elevationLevels).map(([level, layers]) => [level, {
      $type: "shadow",
      $value: layers.map((l) => ({
        color: `{color.shadow.${l.colour}}`,
        offsetX: `${lightDirection.x * l.length}px`,
        offsetY: `${lightDirection.y * l.length}px`,
        blur: `${l.blur}px`,
        spread: "0px",
        ...("inset" in l && l.inset ? { inset: true } : {}),
      })),
    }])),
    // D234 — the mix worked out, since DTCG has no field for its space.
    ...(hasGradients(resolved) && {
      gradient: Object.fromEntries(GRADIENT_NAMES.map((name) => {
        const { angle, mix, use } = GRADIENTS[name];
        const stops = gradientStops(resolved, name);
        return [name, {
          $type: "gradient",
          $value: stops.map((color, i) => ({ color, position: i / (stops.length - 1) })),
          $description: use,
          $extensions: { psi: { angle, mix } },
        }];
      })),
    }),
    typography: Object.fromEntries(typographyCombos.map((c) => [comboName(c), {
      $type: "typography",
      $value: { fontFamily: `{fontFamily.${c.role ?? "sans"}}`, fontSize: `${c.fontSize}px`, lineHeight: `${c.lineHeight}px`, fontWeight: WEIGHT_VALUES[c.weight] },
    }])),
    display: Object.fromEntries(displayCombos.map((d) => [displayName(d), {
      $type: "typography",
      $value: { fontFamily: "{fontFamily.display}", fontSize: d.min === d.max ? `${d.min}px` : `clamp(${d.min}px, ${d.vw}vw, ${d.max}px)`, lineHeight: d.lineHeight, fontWeight: WEIGHT_VALUES[d.weight], letterSpacing: `${d.tracking}em` },
    }])),
    duration: Object.fromEntries(durationScale.map((ms) => [String(ms), { $type: "duration", $value: `${ms}ms` }])),
    easing: Object.fromEntries(
      Object.entries(easings).map(([name, curve]) => [name, { $type: "string", $value: curve }]),
    ),
    // D141 — presets alias the duration and easing groups above.
    motion: Object.fromEntries(Object.entries(motionPresets).map(([name, p]) => [name, {
      duration: { $type: "duration", $value: `{duration.${p.duration}}` },
      ease: { $type: "string", $value: `{easing.${p.ease}}` },
    }])),
    cubicBezier: {
      standard: { $type: "cubicBezier", $value: [0.25, 0.1, 0.25, 1] },
      "in-out": { $type: "cubicBezier", $value: [0.42, 0, 0.58, 1] },
      soft: { $type: "cubicBezier", $value: [0.2, 0.6, 0.2, 1] },
    },
    fontFamily: {
      sans: { $type: "fontFamily", $value: ["ui-sans-serif", "system-ui", "sans-serif"] },
      serif: { $type: "fontFamily", $value: ["Georgia", "Times New Roman", "serif"] },
      mono: { $type: "fontFamily", $value: ["ui-monospace", "SFMono-Regular", "monospace"] },
      display: { $type: "fontFamily", $value: ["ui-sans-serif", "system-ui", "sans-serif"] },
      heading: { $type: "fontFamily", $value: ["ui-sans-serif", "system-ui", "sans-serif"] },
    },
  }, null, 2);
}

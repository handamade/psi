import { spacingScale } from "../src/scales/spacing.js";
import { sizeScale } from "../src/scales/sizes.js";
import { radiusScale } from "../src/scales/radius.js";
import { transparentPaint } from "../src/scales/paint.js";
import { typographyCombos, comboName, comboFontVar, WEIGHT_VALUES, displayCombos, displayName } from "../src/scales/typography.js";
import { durationScale, easings, motionPresets, pressGive, springFallback, springs } from "../src/scales/motion.js";
import { breakpoints, container, zIndex } from "../src/scales/layout.js";
import { borderWidth } from "../src/scales/border.js";
import { disabledOpacity } from "../src/scales/disabled.js";
import { lightDirection } from "../src/scales/elevation.js";
import { focusRing } from "../src/scales/focus-ring.js";
import { lightTheme } from "../src/themes/light.js";
import { componentVars } from "../src/components/registry.js";
import { GRADIENTS, GRADIENT_NAMES } from "../src/gradients.js";
import { tokenVar } from "../src/emit/css.js";

// ── Helpers ───────────────────────────────────────────────────────

function pxToRem(px: number): string {
  // With its unit (D207): calc() drops a declaration that adds a bare 0 to a length.
  if (px === 0) return "0px";
  return `${px / 16}rem`;
}

/** A box that is off: its own state, or its input's. */
const OFF_CONTROL = `.psi-control:is(:disabled, [aria-disabled="true"], :has(.psi-control-input:is(:disabled, [aria-disabled="true"])))`;

// ── Scale CSS custom properties ──────────────────────────────────

/**
 * Generate CSS custom properties for all scales.
 * These go inside the :root block in base.css.
 */
export function emitScaleVarsCSS(): string {
  const lines: string[] = [];

  // Spacing
  for (const px of spacingScale) {
    lines.push(`    --psi-space-${px}: ${pxToRem(px)};`);
  }

  lines.push("");

  // Sizes
  for (const px of sizeScale) {
    lines.push(`    --psi-size-${px}: ${pxToRem(px)};`);
  }

  lines.push("");

  // Radius. 0 keeps its unit (D189): see scales/radius.ts.
  for (const px of radiusScale) {
    lines.push(`    --psi-radius-${px}: ${px === 0 ? "0px" : pxToRem(px)};`);
  }
  lines.push(`    --psi-radius-full: 9999px;`);

  lines.push("");

  // Typography: the shorthand, then its parts (D195) for what takes them apart,
  // such as a data grid's theme. The face is the fourth part: the font role.
  for (const c of typographyCombos) {
    const name = `--psi-text-${comboName(c)}`;
    const [size, line, weight] = [pxToRem(c.fontSize), pxToRem(c.lineHeight), WEIGHT_VALUES[c.weight]];
    lines.push(`    ${name}: ${weight} ${size}/${line} var(${comboFontVar(c)});`);
    lines.push(`    ${name}-size: ${size};`, `    ${name}-line: ${line};`, `    ${name}-weight: ${weight};`);
  }

  lines.push("");

  // Display (D28) — fluid clamp() sizes, pixel-true at both endpoints
  for (const d of displayCombos) {
    const size = d.min === d.max ? pxToRem(d.min) : `clamp(${pxToRem(d.min)}, ${d.vw}vw, ${pxToRem(d.max)})`;
    lines.push(`    --psi-display-${displayName(d)}: ${WEIGHT_VALUES[d.weight]} ${size}/${d.lineHeight} var(--psi-font-display);`);
  }

  lines.push("");

  // Motion (WS3) — durations + named easing curves; see guidance.ts for reduced-motion policy
  for (const ms of durationScale) lines.push(`    --psi-duration-${ms}: ${ms}ms;`);
  // D229: a spring is a plain curve here; emitSpringSupportCSS has the spring.
  for (const [name, curve] of Object.entries(easings)) {
    lines.push(`    --psi-ease-${name}: ${name in springs ? `var(--psi-ease-${springFallback})` : curve};`);
  }
  // Motion presets (D141) — aliases of the scale, so reduced motion reaches them.
  for (const [name, p] of Object.entries(motionPresets)) {
    lines.push(`    --psi-motion-${name}-duration: var(--psi-duration-${p.duration});`);
    lines.push(`    --psi-motion-${name}-ease: var(--psi-ease-${p.ease});`);
  }
  // The press (D229) — px; see scales/motion.ts.
  lines.push(`    --psi-press-give: ${pressGive}px;`);

  lines.push("");
  lines.push(`    --psi-container-max: ${pxToRem(container.max)};`);
  lines.push(`    --psi-gutter: ${pxToRem(container.gutter)};`);
  for (const [name, z] of Object.entries(zIndex)) lines.push(`    --psi-z-${name}: ${z};`);

  // Focus ring (D82) — px literals; see scales/focus-ring.ts.
  lines.push(`    --psi-focus-ring-width: ${focusRing.width}px;`);
  lines.push(`    --psi-focus-ring-offset: ${focusRing.offset}px;`);
  lines.push(`    --psi-focus-ring-offset-inset: ${focusRing.offsetInset}px;`);
  // Border width (D157) — see scales/border.ts.
  lines.push(`    --psi-border-width: ${borderWidth}px;`);
  // The disabled look (D215) — unitless; see scales/disabled.ts.
  lines.push(`    --psi-disabled-opacity: ${disabledOpacity};`);
  // No paint (D189) — see scales/paint.ts.
  lines.push(`    --psi-transparent: ${transparentPaint};`);
  // Light direction (D161) — unitless, page-wide; see scales/elevation.ts.
  lines.push(`    --psi-light-x: ${lightDirection.x};`);
  lines.push(`    --psi-light-y: ${lightDirection.y};`);

  lines.push("");

  // Font stacks
  lines.push(
    `    --psi-font-sans: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji";`,
  );
  lines.push(
    `    --psi-font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;`,
  );
  lines.push(`    --psi-font-serif: Georgia, "Times New Roman", Times, serif;`);
  lines.push(`    --psi-font-display: var(--psi-font-sans);`);
  lines.push(`    --psi-font-heading: var(--psi-font-sans);`);

  lines.push("");

  // Numeral rendering (D62). A token rather than a literal in table.module.css:
  // a literal would be invisible to the manifest, MCP, DTCG and Figma, and
  // unreachable by componentOverrides — the D54/D55 failure mode.
  lines.push(`    --psi-font-variant-numeric: tabular-nums;`);

  return lines.join("\n");
}

/** `--psi-press-give` as a length (D229): then `0` is 0px and a rem is in px, on any
 * element, where a bare `0` would break Switch's sums and press.ts reads px. */
export function emitPressGiveCSS(): string {
  return '@property --psi-press-give {\n  syntax: "<length>";\n  inherits: true;\n  initial-value: 0px;\n}\n';
}

/** The springs (D229), for browsers that know `linear()`. A custom property takes
 * any value, so without the check an older browser would accept the curve here and
 * drop the whole `transition` that reads it. */
export function emitSpringSupportCSS(): string {
  const lines = Object.keys(springs).map((name) => `      --psi-ease-${name}: ${easings[name as keyof typeof springs]};`);
  return [
    "@supports (transition-timing-function: linear(0, 1)) {",
    "  @layer psi.base {",
    "    :root {",
    ...lines,
    "    }",
    "  }",
    "}",
    "",
  ].join("\n");
}

// ── Utility classes ──────────────────────────────────────────────

/**
 * Foreground roles that get a `psi-fg-<role>` colour utility (D94): every
 * `fg*` token of the light theme. Generated rather than listed, so a new fg
 * token gets its utility for free; emit-css.test.ts checks every theme's
 * resolved fg tokens against the emitted classes.
 */
const FG_ROLES: readonly string[] = Object.keys(lightTheme)
  .filter((name) => /^fg[A-Z]/.test(name))
  .map((name) => name.slice(2).replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase());

/**
 * The single description of the spacing-driven utility families (D79).
 *
 * Both `emitUtilitiesCSS` and `emitUtilitiesRoster` generate from this, so the
 * shipped classes and the published roster cannot disagree. A roster written
 * *beside* the emitter rather than *from* it would be a second source of truth
 * — and the promo site's "22 icons" is what a second source of truth looks
 * like six releases later.
 *
 * Grouping is load-bearing for the emitted CSS: each inner array is one block
 * of related declarations emitted per spacing step, with a blank line after
 * the block. Flattening these into one list would reorder the output.
 */
const SPACING_UTILITY_GROUPS: ReadonlyArray<
  ReadonlyArray<{ prefix: string; property: string; description: string }>
> = [
  [{ prefix: "psi-gap", property: "gap", description: "Space between the children of a flex or grid container. It does not make one." }],
  [
    { prefix: "psi-p", property: "padding", description: "Padding on every side." },
    { prefix: "psi-px", property: "padding-inline", description: "Horizontal padding, left and right." },
    { prefix: "psi-py", property: "padding-block", description: "Vertical padding, top and bottom." },
  ],
  [
    { prefix: "psi-m", property: "margin", description: "Margin on every side." },
    { prefix: "psi-mx", property: "margin-inline", description: "Horizontal margin, left and right." },
    { prefix: "psi-my", property: "margin-block", description: "Vertical margin, top and bottom." },
  ],
];

/**
 * What Psi's own parts draw straight on a surface, by component (D234). On the
 * promo gradient each takes the text colour that is gated along it. A ghost
 * button's hover is the accent button's, whose label is that colour too.
 */
const PROMO_INKS: Readonly<Record<string, readonly string[]>> = {
  text: ["fg", "fg-secondary"],
  "page-heading": ["fg"],
  link: ["fg", "fg-hover", "fg-current", "focus-ring"],
  button: ["focus-ring", "outline-fg", "outline-border", "ghost-fg"],
};
const PROMO_FILLS: Readonly<Record<string, string>> = { "ghost-bg-hover": "accent-bg-hover", "ghost-bg-active": "accent-bg-active" };

function promoTokens(value: (component: string, key: string) => string): string {
  return [
    ...Object.entries(PROMO_INKS).flatMap(([component, keys]) => keys.map((key) => [component, key] as const)),
    ...Object.keys(PROMO_FILLS).map((key) => ["button", key] as const),
  ].map(([component, key]) => `--psi-${component}-${key}: ${value(component, key)};`).join(" ");
}
const ON_PROMO = promoTokens((_, key) => (key in PROMO_FILLS ? `var(--psi-button-${PROMO_FILLS[key]})` : "var(--psi-fg-on-accent)"));
const OFF_PROMO = promoTokens((component, key) => componentVars[component]![key]!);

/**
 * Generate utility classes for spacing, sizing, and typography.
 * Wrapped in @layer psi.utilities.
 */
export function emitUtilitiesCSS(): string {
  const lines: string[] = [];

  lines.push("@layer psi.utilities {");

  for (const group of SPACING_UTILITY_GROUPS) {
    for (const px of spacingScale) {
      for (const { prefix, property } of group) {
        lines.push(`  .${prefix}-${px} { ${property}: var(--psi-space-${px}); }`);
      }
    }
    lines.push("");
  }

  // Foreground colour (D94) — beats a component's own colour, as every
  // utility does now that component CSS is layered.
  for (const role of FG_ROLES) {
    lines.push(`  .psi-fg-${role} { color: var(--psi-fg-${role}); }`);
  }

  lines.push("");

  // Typography utilities
  for (const c of typographyCombos) {
    lines.push(`  .psi-text-${comboName(c)} { font: var(--psi-text-${comboName(c)}); }`);
  }

  lines.push("");

  // Tabular numerals (D62)
  lines.push(`  .psi-tabular { font-variant-numeric: var(--psi-font-variant-numeric); }`);

  lines.push("");

  // Display utilities (D28) — tracking + uppercase, since font shorthand can't carry them
  for (const d of displayCombos) {
    lines.push(`  .psi-display-${displayName(d)} { font: var(--psi-display-${displayName(d)}); letter-spacing: ${d.tracking}em; text-transform: uppercase; }`);
  }

  lines.push("");
  lines.push(`  .psi-container { max-width: var(--psi-container-max); margin-inline: auto; padding-inline: var(--psi-gutter); }`);
  lines.push(`  /* Gutter narrows under md — breakpoint baked at build time (D31). */`);
  lines.push(`  @media (max-width: ${breakpoints.md}px) {`);
  lines.push(`    :root { --psi-gutter: ${pxToRem(container.gutterNarrow)}; }`);
  lines.push(`  }`);

  lines.push("");
  // D141: on the raw scale, not a preset. A brand's filter fading to true
  // colour over a long, ambient time; no component shares it (D35).
  lines.push(`  .psi-media-tint { filter: var(--psi-media-tint); transition: filter var(--psi-duration-450) var(--psi-ease-soft); }`);
  lines.push(`  .psi-media-tint:hover, .psi-media-tint:focus-visible { filter: none; }`);
  lines.push("");
  lines.push("  /* Text link (D119): the one copy of the rules; the React Link applies");
  lines.push("     this class. Underlined at rest, always: the accent is ~2:1 against");
  lines.push("     body text, so colour alone cannot mark a link (WCAG 1.4.1). The");
  lines.push("     current-page rule comes last so it also wins on hover. */");
  lines.push(`  .psi-link { color: var(--psi-link-fg); text-decoration-line: underline; text-decoration-thickness: var(--psi-link-underline-thickness); text-decoration-color: currentColor; text-underline-offset: var(--psi-link-underline-offset); transition: color var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease), text-decoration-thickness var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease); }`);
  lines.push(`  .psi-link:hover { color: var(--psi-link-fg-hover); text-decoration-thickness: var(--psi-link-underline-thickness-hover); }`);
  lines.push(`  .psi-link:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-link-focus-ring); outline-offset: var(--psi-focus-ring-offset); border-radius: var(--psi-link-radius); }`);
  lines.push(`  .psi-link[aria-current="page"] { color: var(--psi-link-fg-current); font-weight: var(--psi-link-font-weight-current); text-decoration-line: none; }`);

  lines.push("");
  lines.push(`  .psi-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }`);

  lines.push("");
  lines.push("  /* Struck (D153): a value that is no longer current. The line is the");
  lines.push("     text's own gated colour; from-font takes the font's strikeout");
  lines.push("     thickness, so it scales. A line is not announced: pair it with");
  lines.push("     words (Tag, StatusTag, Text and DescriptionItem add a hidden word). */");
  lines.push(`  .psi-struck { text-decoration-line: line-through; text-decoration-thickness: from-font; text-decoration-color: currentColor; }`);

  lines.push("");
  lines.push("  /* Own controls (D155): Psi's field looks for a control Psi did not write.");
  lines.push("     .psi-control goes on the visible box. When the box wraps the element");
  lines.push("     that takes focus, that element takes .psi-control-input and the box");
  lines.push("     reads its state. State comes from aria-invalid, :disabled,");
  lines.push("     aria-disabled and :focus-visible. Order is load-bearing: focus is last,");
  lines.push("     so the ring replaces the error edge. No size, padding, font or fill. */");
  lines.push(`  .psi-control { position: relative; box-sizing: border-box; border: var(--psi-border-width) solid var(--psi-border-control); border-radius: var(--psi-control-radius); transition: border-color var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease), outline var(--psi-motion-feedback-duration) var(--psi-motion-feedback-ease); }`);
  lines.push(`  .psi-control:where(:hover:not(:disabled, [aria-disabled="true"], :has(.psi-control-input:is(:disabled, [aria-disabled="true"])))) { border-color: var(--psi-border-control-hover); }`);
  lines.push(`  .psi-control-borderless { border-color: transparent; }`);
  lines.push(`  .psi-control:is([aria-invalid="true"], :has(.psi-control-input[aria-invalid="true"])) { border-color: var(--psi-fg-danger); }`);
  lines.push(`  ${OFF_CONTROL} { opacity: var(--psi-disabled-opacity); cursor: not-allowed; }`);
  lines.push(`  .psi-control:is(:focus-visible, :has(.psi-control-input:focus-visible)) { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset-inset); border-color: transparent; }`);
  lines.push("  /* opacity fades the ring with the box. An aria-disabled box keeps focus, and");
  lines.push("     at 0.7 its ring clears 3:1, as Button's does (D179, D191). */");
  lines.push(`  .psi-control:is([aria-disabled="true"], :has(.psi-control-input[aria-disabled="true"])):is(:focus-visible, :has(.psi-control-input:focus-visible)) { opacity: max(0.7, var(--psi-disabled-opacity)); }`);
  lines.push(`  .psi-control-input { outline-offset: var(--psi-focus-ring-offset-inset); }`);
  lines.push(`  .psi-control .psi-control-input:focus-visible { outline: var(--psi-focus-ring-width) solid transparent; }`);
  lines.push(`  .psi-control-input:is(:disabled, [aria-disabled="true"]) { cursor: not-allowed; }`);
  lines.push("  /* Forced colours paint a transparent outline: without this the input");
  lines.push("     would draw a second ring inside the box's (D179). */");
  lines.push("  @media (forced-colors: active) {");
  lines.push("    .psi-control .psi-control-input:focus-visible { outline: none; }");
  lines.push("    /* Off is grey at full strength, as Psi's own controls are (D215): faded grey");
  lines.push("       is under 3:1. Important, or a colour of the app's own inside the box, or");
  lines.push("       the focused box's 0.7, would win. */");
  lines.push(`    ${OFF_CONTROL} { opacity: 1 !important; border-color: GrayText !important; color: GrayText !important; }`);
  lines.push(`    ${OFF_CONTROL} * { color: inherit !important; }`);
  lines.push("  }");

  lines.push("");
  lines.push("  /* Focus ring (D179): Psi's ring and nothing else, for an element Psi did");
  lines.push("     not write: a heading that takes focus, a row in a list. The inset");
  lines.push("     one draws it inside, where an outside ring would be clipped. */");
  lines.push(`  .psi-focus-ring:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset); }`);
  lines.push(`  .psi-focus-ring-inset:focus-visible { outline: var(--psi-focus-ring-width) solid var(--psi-border-focus); outline-offset: var(--psi-focus-ring-offset-inset); }`);

  lines.push("");
  lines.push("  /* Popup surface (D179): what Menu and Combobox draw, on a popup Psi did");
  lines.push("     not write. No font, size, position or overflow. */");
  lines.push(`  .psi-popup { padding: var(--psi-popup-padding); border: var(--psi-border-width) solid var(--psi-popup-border); border-radius: var(--psi-popup-radius); background: var(--psi-popup-bg); color: var(--psi-popup-fg); box-shadow: var(--psi-popup-shadow); }`);

  lines.push("");
  lines.push("  /* Gradients (D234): the theme's own, with the text colour that is gated");
  lines.push("     along the whole of it. The flat colour is for a theme file built before");
  lines.push("     them. On the promo, Psi's text, links and quiet buttons take its text");
  lines.push("     colour. A popup or a dialog opened from it, or another gradient on it,");
  lines.push("     does not. */");
  for (const name of GRADIENT_NAMES) {
    const { from, marks, ground } = GRADIENTS[name];
    const tokens = name === "promo" ? ` ${ON_PROMO}` : "";
    lines.push(`  .psi-gradient-${name} { background-color: var(${tokenVar(from)}, var(${tokenVar(ground)})); background-image: var(--psi-gradient-${name}); color: var(${tokenVar(marks[0].fg)});${tokens} }`);
  }
  lines.push(`  .psi-gradient-promo :is([popover], dialog, .psi-gradient-hero, .psi-gradient-feature) { ${OFF_PROMO} }`);
  const all = `:is(${GRADIENT_NAMES.map((name) => `.psi-gradient-${name}`).join(", ")})`;
  lines.push("  /* A forced palette has no gradient, and paper has no background, so there");
  lines.push("     the text goes back to the page's. */");
  lines.push("  @media (forced-colors: active) {");
  lines.push(`    ${all} { background-image: none; background-color: Canvas; }`);
  lines.push("  }");
  lines.push("  @media print {");
  lines.push(`    ${all} { background-image: none; background-color: transparent; color: var(--psi-fg-primary); }`);
  lines.push(`    .psi-gradient-promo { ${OFF_PROMO} }`);
  lines.push("  }");

  lines.push("");
  lines.push("  /* Reduced motion (D30): every duration token is 0.01ms; anything driven by");
  lines.push("     --psi-duration-* complies for free. psi.utilities wins over psi.base. */");
  lines.push("  @media (prefers-reduced-motion: reduce) {");
  lines.push("    :root {");
  for (const ms of durationScale) lines.push(`      --psi-duration-${ms}: 0.01ms;`);
  lines.push("    }");
  lines.push("    /* D229: no give under a press, in one step either. On a nested theme too,");
  lines.push("       which may set its own. */");
  lines.push("    :root, [data-psi-theme] { --psi-press-give: 0px; }");
  lines.push("  }");

  lines.push("}");

  return lines.join("\n") + "\n";
}

export interface UtilityFamily {
  /** Class prefix with a `-*` suffix for scaled families, or the bare class. */
  prefix: string;
  /** What it is for, in the words someone would search for (D205). */
  description: string;
  /** CSS property (or comma-separated properties) the family sets. */
  property: string;
  /** Spacing steps the family is built from, or null when it is not scaled. */
  scale: number[] | null;
  classes: string[];
}

/**
 * Machine-readable roster of every utility class (D79).
 *
 * Generated from the same `SPACING_UTILITY_GROUPS` that produces the CSS, so a
 * class cannot exist in one and not the other. This is the icon-roster fix
 * generalised: before it, `psi-m-*` and `psi-p-*` appeared in no llms.txt, no
 * guidance.json and no manifest.json, so the only way to learn they existed was
 * to read utilities.css.
 */
export function emitUtilitiesRoster(): {
  note: string;
  families: UtilityFamily[];
  classes: string[];
} {
  const families: UtilityFamily[] = [];

  for (const group of SPACING_UTILITY_GROUPS) {
    for (const { prefix, property, description } of group) {
      families.push({
        prefix: `${prefix}-*`,
        description,
        property,
        scale: [...spacingScale],
        classes: spacingScale.map((px) => `${prefix}-${px}`),
      });
    }
  }

  families.push({
    prefix: "psi-fg-*",
    description: "Text colour from a foreground token: secondary, tertiary, accent, success, warning, danger and the rest.",
    property: "color",
    scale: null,
    classes: FG_ROLES.map((role) => `psi-fg-${role}`),
  });

  families.push({
    prefix: "psi-text-*",
    description: "A type size with its line height and weight.",
    property: "font",
    scale: null,
    classes: typographyCombos.map((c) => `psi-text-${comboName(c)}`),
  });

  families.push({
    prefix: "psi-display-*",
    description: "Large uppercase headline text for a landing page or a hero.",
    property: "font, letter-spacing, text-transform",
    scale: null,
    classes: displayCombos.map((d) => `psi-display-${displayName(d)}`),
  });

  families.push({
    prefix: "psi-tabular",
    description: "Digits of equal width, so numbers line up in a column.",
    property: "font-variant-numeric",
    scale: null,
    classes: ["psi-tabular"],
  });

  families.push({
    prefix: "psi-container",
    description: "The page's centred column, with a maximum width and side gutters.",
    property: "max-width, margin-inline, padding-inline",
    scale: null,
    classes: ["psi-container"],
  });

  families.push({
    prefix: "psi-media-tint",
    description: "The brand's tint over an image or a video, which clears on hover and focus.",
    property: "filter",
    scale: null,
    classes: ["psi-media-tint"],
  });

  families.push({
    prefix: "psi-link",
    description: "A text link's look on an element that is not the Link component.",
    property: "color, text-decoration, text-underline-offset, transition, outline, font-weight",
    scale: null,
    classes: ["psi-link"],
  });

  families.push({
    prefix: "psi-sr-only",
    description: "Visually hidden text that a screen reader still reads.",
    property: "position, width, height, padding, margin, overflow, clip, clip-path, white-space, border",
    scale: null,
    classes: ["psi-sr-only"],
  });

  families.push({
    prefix: "psi-struck",
    description: "A line through text: a value that is no longer current, such as an old price.",
    property: "text-decoration-line, text-decoration-thickness, text-decoration-color",
    scale: null,
    classes: ["psi-struck"],
  });

  families.push({
    prefix: "psi-control",
    description: "The border, hover, error, disabled and focus states of a form control you build yourself.",
    property: "position, box-sizing, border, border-radius, transition, opacity, cursor, outline, outline-offset",
    scale: null,
    classes: ["psi-control", "psi-control-borderless", "psi-control-input"],
  });

  families.push({
    prefix: "psi-focus-ring",
    description: "Psi's focus ring on an element of your own; the inset one draws it inside.",
    property: "outline, outline-offset",
    scale: null,
    classes: ["psi-focus-ring", "psi-focus-ring-inset"],
  });

  families.push({
    prefix: "psi-popup",
    description: "The surface of a menu or popup you build yourself: background, border, corners and shadow.",
    property: "padding, border, border-radius, background, color, box-shadow",
    scale: null,
    classes: ["psi-popup"],
  });

  families.push({
    prefix: "psi-gradient-*",
    description: "A background gradient in the theme's own colours, with text that reads on all of it: hero, promo, feature.",
    property: "background-color, background-image, color",
    scale: null,
    classes: GRADIENT_NAMES.map((name) => `psi-gradient-${name}`),
  });

  return {
    note:
      "Every utility class shipped in utilities.css, generated from the same source as the CSS. Scaled utility families set one property each and create no layout context: .psi-gap-* sets gap only, so pair it with display:flex or grid yourself. The bare/fixed utilities (.psi-container, .psi-media-tint, .psi-link, .psi-sr-only, .psi-struck, .psi-control, .psi-focus-ring, .psi-popup, .psi-gradient-*) set several. Every utility sits in @layer psi.utilities, above @layer psi.components, so on a component root it beats the component's own value. Import @handamade/psi-tokens/utilities.css — it is required, not optional; .psi-container and the rule that makes every duration 0.01ms under prefers-reduced-motion live there.",
    families,
    classes: [...new Set(families.flatMap((f) => f.classes))].sort(),
  };
}

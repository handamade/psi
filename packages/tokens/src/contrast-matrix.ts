import { wcagContrast, formatHex, interpolate, rgb } from "culori";
import type { ResolvedToken } from "./dsl/types.js";
import type { ResolvedTheme } from "./dsl/resolver.js";

// ── Types ──────────────────────────────────────────────────────────

export interface ContrastPair {
  fg: string;
  bg: string;
  minRatio: number;
  /** The surfaces under a translucent `bg`, topmost first (D173): a tag's tint
   * on a selected table row is over `["fillTintAccent", "bgSecondary"]`.
   * @default ["bgPrimary"] */
  over?: readonly string[];
  /** `bg` drawn at this many times its own alpha, up to solid: a hovered or
   * pressed tint (D223). @default 1 */
  strength?: number;
  /** `fg` mixed in oklab with another ink, of which it keeps this share (D223).
   * @default the token alone */
  mixed?: { share: number; with: string };
}

export interface ContrastResult extends ContrastPair {
  ratio: number;
  pass: boolean;
}

// ── Alpha compositing ─────────────────────────────────────────────

/**
 * Composite a foreground hex color with alpha onto an opaque background hex.
 * Uses sRGB blending (gamma-encoded): mixed = fg * alpha + bg * (1 - alpha).
 * Returns an opaque hex color matching browser rendering.
 */
export function compositeHex(fgHex: string, alpha: number, bgHex: string): string {
  const f = rgb(fgHex);
  const b = rgb(bgHex);
  if (!f) throw new Error(`compositeHex: unparseable color "${fgHex}"`);
  if (!b) throw new Error(`compositeHex: unparseable color "${bgHex}"`);
  const hex = formatHex({
    mode: "rgb",
    r: f.r * alpha + b.r * (1 - alpha),
    g: f.g * alpha + b.g * (1 - alpha),
    b: f.b * alpha + b.b * (1 - alpha),
  });
  if (!hex) throw new Error(`compositeHex: could not format the blend of "${fgHex}" and "${bgHex}"`);
  return hex;
}

/** The opaque colour a token draws over an opaque background: itself, or its
 * blend with the background when it carries alpha. */
function drawnOver(token: ResolvedToken, bgHex: string): string {
  const alpha = token.oklch.alpha ?? 1;
  return alpha >= 1 ? token.hex : compositeHex(token.hex, alpha, bgHex);
}

/** A pair's background in words, with the surfaces it names under it. */
export function describeBackground(pair: Pick<ContrastPair, "bg" | "over" | "strength">): string {
  const bg = pair.strength === undefined ? pair.bg : `${pair.bg} at ${pair.strength} times its strength`;
  return [bg, ...(pair.over ?? [])].join(" over ");
}

/** A measured value for a reader, rounded: down where rounding would reach the
 * limit it is under (D219). The limit has at most `decimals` places. A ratio of 4.497 read "4.5 (need 4.5)". */
export function belowLimit(value: number, limit: number, decimals: number): number {
  const scale = 10 ** decimals;
  const rounded = Math.round(value * scale) / scale;
  return value < limit && rounded >= limit ? (Math.round(limit * scale) - 1) / scale : rounded;
}

// ── Contrast checker ──────────────────────────────────────────────

/**
 * Check contrast ratios for a set of fg/bg pairs in a resolved theme.
 *
 * Alpha handling:
 * - bg with alpha (e.g. fillTint*) is composited onto the surfaces the pair
 *   names in `over`, bgPrimary when it names none
 * - fg with alpha (e.g. fgSecondary) is composited onto that result, the
 *   background as drawn (D175: it was the bg token's raw colour, which scored
 *   text on a tint far too high)
 */
export function checkContrast(
  resolved: ResolvedTheme,
  pairs: ContrastPair[],
): ContrastResult[] {
  const bgPrimary = resolved.bgPrimary;
  if (!bgPrimary) {
    throw new Error("Theme must include bgPrimary for contrast checking");
  }

  return pairs.map((pair) => {
    const fgToken = resolved[pair.fg];
    const bgToken = resolved[pair.bg];

    if (!fgToken) {
      throw new Error(`Unknown foreground token: "${pair.fg}"`);
    }
    if (!bgToken) {
      throw new Error(`Unknown background token: "${pair.bg}"`);
    }

    // Resolve effective bg: composite the stack from the bottom up. An opaque
    // layer hides everything under it.
    const stack = (pair.over ?? ["bgPrimary"]).map((name) => {
      const surface = resolved[name];
      if (!surface) throw new Error(`Unknown surface token: "${name}"`);
      return surface;
    });
    const { strength, mixed } = pair;
    const ground = strength === undefined
      ? bgToken
      : { ...bgToken, oklch: { ...bgToken.oklch, alpha: Math.min(1, (bgToken.oklch.alpha ?? 1) * strength) } };
    const effectiveBgHex = [ground, ...stack].reduceRight(
      (below, layer) => drawnOver(layer, below),
      bgPrimary.hex,
    );

    let effectiveFgHex = drawnOver(fgToken, effectiveBgHex);
    if (mixed) {
      const other = resolved[mixed.with];
      if (!other) throw new Error(`Unknown foreground token: "${mixed.with}"`);
      effectiveFgHex = formatHex(interpolate([drawnOver(other, effectiveBgHex), effectiveFgHex], "oklab")(mixed.share))!;
    }

    const ratio = wcagContrast(effectiveFgHex, effectiveBgHex);

    return {
      ...pair,
      ratio: belowLimit(ratio, pair.minRatio, 2),
      pass: ratio >= pair.minRatio,
    };
  });
}

// ── Default contrast pairs ────────────────────────────────────────

const bgSurfaces = [
  "bgPrimary",
  "bgSecondary",
  "fillNeutral1",
  "fillNeutral2",
  "fillNeutral3",
  "fillNeutral4",
  "fillNeutral5",
  "fillNeutral6",
];

/** What a tag's tint can sit on (D173): the page, a Panel or a Table's row at
 * rest, a hovered row, and a selected one. `Table` paints its rows on
 * `--psi-surface-bg` (bgSecondary), `row-bg-hover` is fillNeutral3 and
 * `row-bg-selected` is fillTintAccent. */
const TAG_SURFACES: ReadonlyArray<readonly string[]> = [
  ["bgPrimary"],
  ["bgSecondary"],
  ["fillNeutral3"],
  ["fillTintAccent", "bgSecondary"],
];

/**
 * Standard WCAG AA contrast pairs that every theme must pass.
 */
export const wcagAAPairs: ContrastPair[] = [
  // fgPrimary on all surfaces
  ...bgSurfaces.map((bg) => ({ fg: "fgPrimary", bg, minRatio: 4.5 })),

  // fgSecondary on all surfaces
  ...bgSurfaces.map((bg) => ({ fg: "fgSecondary", bg, minRatio: 4.5 })),

  // Semantic fg on primary background
  { fg: "fgAccent", bg: "bgPrimary", minRatio: 4.5 },
  { fg: "fgSuccess", bg: "bgPrimary", minRatio: 4.5 },
  { fg: "fgWarning", bg: "bgPrimary", minRatio: 4.5 },
  { fg: "fgDanger", bg: "bgPrimary", minRatio: 4.5 },

  // Semantic fg on their tint backgrounds
  { fg: "fgAccent", bg: "fillTintAccent", minRatio: 4.5 },
  { fg: "fgSuccess", bg: "fillTintSuccess", minRatio: 4.5 },
  { fg: "fgWarning", bg: "fillTintWarning", minRatio: 4.5 },
  { fg: "fgDanger", bg: "fillTintDanger", minRatio: 4.5 },

  // Primary text on a selected table row's accent wash (D62). Distinct from
  // the fgAccent/fillTintAccent pair above: a selected row keeps ordinary
  // body text, it does not recolor it to the accent.
  { fg: "fgPrimary", bg: "fillTintAccent", minRatio: 4.5 },

  // Body text on the status tints (D86): Banner and InlineAlert set their
  // title and body in fgPrimary on fill-tint-{success,warning,danger}. The
  // tints are 12–15% of the status foreground over the canvas, so every
  // shipped theme clears this by a wide margin; it is gated because a
  // consumer theme built with psi-theme (D81) is held to the same matrix.
  { fg: "fgPrimary", bg: "fillTintSuccess", minRatio: 4.5 },
  { fg: "fgPrimary", bg: "fillTintWarning", minRatio: 4.5 },
  { fg: "fgPrimary", bg: "fillTintDanger", minRatio: 4.5 },

  // Toast's status icon on the elevated surface (D64/D65). The three pairs
  // above gate these foregrounds on bgPrimary; --psi-surface-bg — what Toast,
  // Menu and Dialog all alias — resolves to bgSecondary, which was ungated for
  // the semantic foregrounds until Toast put an icon there. Held at 4.5 even
  // though an icon is non-text content (WCAG 1.4.11 would allow 3.0): the
  // colours clear 4.5 anyway, and the matrix's posture is a single floor.
  { fg: "fgSuccess", bg: "bgSecondary", minRatio: 4.5 },
  { fg: "fgWarning", bg: "bgSecondary", minRatio: 4.5 },
  { fg: "fgDanger", bg: "bgSecondary", minRatio: 4.5 },

  // A text link on the elevated surface (D119). --psi-surface-bg — what
  // Panel, Card, Dialog and Menu alias — resolves to bgSecondary, and the
  // accent was gated only on bgPrimary and its own tint. .psi-link puts it
  // there as running text.
  { fg: "fgAccent", bg: "bgSecondary", minRatio: 4.5 },

  // A status label on its own tint, wherever the tag sits (D173): StatusTag and
  // a subtle Tag. The fg{Status}/fillTint{Status} pairs above measure the page
  // only; on a selected row fgSuccess read 4.13 in light.
  // The accent label of a subtle Tag is held there too (D197): 4.47 before.
  ...["Success", "Warning", "Danger", "Accent"].flatMap((status) =>
    TAG_SURFACES.map((over) => ({ fg: `fg${status}OnTint`, bg: `fillTint${status}`, over, minRatio: 4.5 })),
  ),

  // Secondary text on a tint (D197): the label of a subtle neutral tag, on the
  // same surfaces, and a Field's hint or a caption inside an InlineAlert or a
  // Banner, on the page and on a Panel.
  ...TAG_SURFACES.map((over) => ({ fg: "fgSecondary", bg: "fillTintNeutral", over, minRatio: 4.5 })),
  ...["Success", "Warning", "Danger"].flatMap((status) =>
    [["bgPrimary"], ["bgSecondary"]].map((over) => ({ fg: "fgSecondary", bg: `fillTint${status}`, over, minRatio: 4.5 })),
  ),
];

/** A subtle neutral tag against what it sits on (D197). WCAG asks nothing of
 * it, since the word carries the meaning, but `fillNeutral2` was the page's own
 * colour in light and a row's own in dark, 1.00:1: no background at all. The
 * status tints read 1.17 and more. Psi's own themes are held to this; a
 * consumer's is warned. */
export const tintSeparationPairs: ContrastPair[] = TAG_SURFACES.map(([bg, ...over]) => ({
  fg: "fillTintNeutral",
  bg: bg!,
  ...(over.length > 0 && { over }),
  minRatio: 1.1,
}));

/** Solid component-variant labels on their variant backgrounds (spec: "every
 * button/tag label on its variant background ≥ 4.5"). Tint-variant labels are
 * already covered by the fg-on-tint pairs in wcagAAPairs. */
export const componentLabelPairs: ContrastPair[] = [
  { fg: "fgOnAccent", bg: "fillAccent", minRatio: 4.5 },     // Button/IconButton/Tag accent label, Checkbox check, outline hover (D37)
  { fg: "fgStaticWhite", bg: "fillDanger", minRatio: 4.5 },  // Button/IconButton/Tag danger
  { fg: "fgStaticWhite", bg: "fillSuccess", minRatio: 4.5 }, // Tag success
  { fg: "fgStaticBlack", bg: "fillWarning", minRatio: 4.5 }, // Tag warning (D22)
  { fg: "fgOnInverted", bg: "bgInverted", minRatio: 4.5 },   // Tooltip label (D46 inversion pair)
];

/** WCAG 1.4.11 non-text contrast (D106): 3:1 for the visual information that
 * identifies a control. An unchecked checkbox or radio is identified by its
 * outline alone, and a text field by its border alone (D120: Input, Select and
 * Textarea rest on borderControl and hover on borderControlHover). Each is
 * checked against the control's own fill (bgPrimary) and the surface it sits
 * on (bgPrimary on the canvas, bgSecondary on Panel, Dialog and Menu). An
 * unchecked Switch is identified by its track (D122: fillControl, and
 * fillControlHover on hover) against the surface, and its state by the white
 * thumb against the track; the thumb pairs composite the track onto bgPrimary.
 * A checked one is identified by fillAccent against the surface (D191); its
 * thumb is fgOnAccent, held at 4.5 in component-text.ts.
 * The focus ring (D82) is gated against both surfaces too (D146): UI SDK's bridge
 * routes its whole focus story through `borderFocus`. The ring of an action
 * inside an InlineAlert or a Banner is drawn on that component's fill, so it is
 * gated on all four of them (D175). */
export const nonTextPairs: ContrastPair[] = [
  { fg: "borderControl", bg: "bgPrimary", minRatio: 3 },
  { fg: "borderControl", bg: "bgSecondary", minRatio: 3 },
  { fg: "borderControlHover", bg: "bgPrimary", minRatio: 3 },
  { fg: "borderControlHover", bg: "bgSecondary", minRatio: 3 },
  { fg: "fillControl", bg: "bgPrimary", minRatio: 3 },
  { fg: "fillControl", bg: "bgSecondary", minRatio: 3 },
  { fg: "fillControlHover", bg: "bgPrimary", minRatio: 3 },
  { fg: "fillControlHover", bg: "bgSecondary", minRatio: 3 },
  { fg: "fillStaticWhite", bg: "fillControl", minRatio: 3 },
  { fg: "fillStaticWhite", bg: "fillControlHover", minRatio: 3 },
  { fg: "fillAccent", bg: "bgPrimary", minRatio: 3 },   // checked Switch track, D191
  { fg: "fillAccent", bg: "bgSecondary", minRatio: 3 }, // the same on Panel and Dialog
  { fg: "borderFocus", bg: "bgPrimary", minRatio: 3 },   // focus ring, D82 (D146)
  { fg: "borderFocus", bg: "bgSecondary", minRatio: 3 }, // focus ring on Panel, Dialog, Menu (D146)
  // focus ring on InlineAlert's and Banner's fills, D175
  { fg: "borderFocus", bg: "fillNeutral3", minRatio: 3 },
  { fg: "borderFocus", bg: "fillTintSuccess", minRatio: 3 },
  { fg: "borderFocus", bg: "fillTintWarning", minRatio: 3 },
  { fg: "borderFocus", bg: "fillTintDanger", minRatio: 3 },
  // D162 — each chart series is a graphical object (WCAG 1.4.11) on the page
  // and on a Panel or Card.
  ...[1, 2, 3, 4, 5, 6].flatMap((n) => [
    { fg: `dataSeries${n}`, bg: "bgPrimary", minRatio: 3 },
    { fg: `dataSeries${n}`, bg: "bgSecondary", minRatio: 3 },
  ]),
  // D173 — StatusTag's shape carries the status without colour, so its outline
  // is a graphical object on the tag's own background: tinted, then solid.
  { fg: "fgSuccessOnTint", bg: "fillTintSuccess", minRatio: 3 },
  { fg: "fgWarningOnTint", bg: "fillTintWarning", minRatio: 3 },
  { fg: "fgDangerOnTint", bg: "fillTintDanger", minRatio: 3 },
  { fg: "fgSecondary", bg: "fillTintNeutral", minRatio: 3 },
  { fg: "fgStaticWhite", bg: "fillSuccess", minRatio: 3 },
  { fg: "fgStaticBlack", bg: "fillWarning", minRatio: 3 },
  { fg: "fgStaticWhite", bg: "fillDanger", minRatio: 3 },
  { fg: "fgPrimary", bg: "fillTintNeutralStrong", minRatio: 3 },
];

/** A solid neutral tag (D207): its background against what it sits on, and its
 * label on it. It was `fillNeutral3`, a hovered row's own colour, and 1.06 on
 * the light page. WCAG asks nothing of the first, as with a subtle tag above:
 * Psi's own themes are held to it and a consumer's is warned. */
export const solidNeutralPairs: ContrastPair[] = [
  ...TAG_SURFACES.map(([bg, ...over]) => ({ fg: "fillTintNeutralStrong", bg: bg!, ...(over.length > 0 && { over }), minRatio: 1.2 })),
  ...TAG_SURFACES.map((over) => ({ fg: "fgPrimary", bg: "fillTintNeutralStrong", over, minRatio: 4.5 })),
];

/** A link, and a `Field`'s error, in an `InlineAlert` or a `Banner` of any
 * status, on the page and on a Panel (D207). Psi's own themes and the ones
 * generated from a brand are held to it; a consumer's is warned. */
export const alertTextPairs: ContrastPair[] = ["fgAccent", "fgDanger"].flatMap((fg) => [
  { fg, bg: "fillNeutral3", minRatio: 4.5 },
  ...["Success", "Warning", "Danger"].flatMap((status) =>
    [["bgPrimary"], ["bgSecondary"]].map((over) => ({ fg, bg: `fillTint${status}`, over, minRatio: 4.5 })),
  ),
]);

/** The label of a `danger-subtle` button at rest (D215), wherever it stands: it
 * was held on the page alone. Psi's own themes are held to it. A theme that
 * misses it takes `fgDangerOnTint` there instead (emit/danger-label.ts). */
export const dangerButtonPairs: ContrastPair[] = TAG_SURFACES.map((over) => ({
  fg: "fgDanger", bg: "fillTintDanger", over, minRatio: 4.5,
}));

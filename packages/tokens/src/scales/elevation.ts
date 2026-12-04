/** Elevation (D161). A level is a shadow on top of a surface and its border,
 * never in place of the border: forced-colours mode drops box-shadow, and the
 * border is what keeps a layer visible there.
 *
 * One light lights the whole page. `lightDirection` points from the light
 * toward the page, unitless; the default puts the light up and to the left,
 * so shadows fall down and a little to the right and the top and left edges
 * are lit. A page moves the light by setting --psi-light-x and --psi-light-y
 * on :root. Page-wide only: the levels are declared on :root and on every
 * [data-psi-theme] element, so a direction set anywhere else does not reach
 * them. */
export const lightDirection = { x: 0.5, y: 1 } as const;

export interface ShadowLayer {
  /** Which theme colour: --psi-shadow-highlight, -key or -ambient. */
  colour: "highlight" | "key" | "ambient";
  /** Offset length in px; the offset is the light direction times this. */
  length: number;
  /** Blur radius in px. */
  blur: number;
  /** The lit edge: an inner shadow on the side that faces the light. */
  inset?: true;
}

const litEdge: ShadowLayer = { colour: "highlight", length: 1, blur: 0, inset: true };

/** Three levels, by role (flat has no shadow). Each is the lit edge, a tight
 * key shadow and a soft ambient one, longer and softer as the level rises. */
export const elevationLevels = {
  raised: [litEdge, { colour: "key", length: 1, blur: 2 }, { colour: "ambient", length: 2, blur: 8 }],
  overlay: [litEdge, { colour: "key", length: 2, blur: 4 }, { colour: "ambient", length: 8, blur: 24 }],
  modal: [litEdge, { colour: "key", length: 4, blur: 8 }, { colour: "ambient", length: 16, blur: 48 }],
} as const satisfies Record<string, readonly ShadowLayer[]>;

export type ElevationLevel = keyof typeof elevationLevels;

/** A level as a box-shadow value that follows the page's light. */
export function shadowCSS(layers: readonly ShadowLayer[]): string {
  return layers
    .map(
      (l) =>
        `${l.inset ? "inset " : ""}calc(var(--psi-light-x) * ${l.length}px) calc(var(--psi-light-y) * ${l.length}px) ${l.blur}px var(--psi-shadow-${l.colour})`,
    )
    .join(", ");
}

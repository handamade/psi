export type MarkerShape = "circle" | "square" | "triangle" | "diamond" | "cross" | "ring";

/** Series 1 to 6, in order (D166). A ring is drawn hollow. */
export const MARKERS: MarkerShape[] = ["circle", "square", "triangle", "diamond", "cross", "ring"];

/** A marker as a closed path centred on (cx, cy), about 2r across. */
export function markerPath(shape: MarkerShape, cx: number, cy: number, r = 4): string {
  switch (shape) {
    case "circle":
    case "ring":
      return `M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
    case "square":
      return `M${cx - r},${cy - r}h${2 * r}v${2 * r}h${-2 * r}Z`;
    case "triangle": {
      const s = r * 1.2;
      return `M${cx},${cy - s}L${cx + s},${cy + s * 0.8}L${cx - s},${cy + s * 0.8}Z`;
    }
    case "diamond": {
      const s = r * 1.3;
      return `M${cx},${cy - s}L${cx + s},${cy}L${cx},${cy + s}L${cx - s},${cy}Z`;
    }
    case "cross": {
      const a = r * 1.2;
      const b = r * 0.45;
      return `M${cx - b},${cy - a}H${cx + b}V${cy - b}H${cx + a}V${cy + b}H${cx + b}V${cy + a}H${cx - b}V${cy + b}H${cx - a}V${cy - b}H${cx - b}Z`;
    }
  }
}

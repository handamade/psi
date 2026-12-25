/** A bar with a rounded data end and a square end at the baseline. Radius 0 draws a square segment. */
export function roundedBar(x: number, y: number, w: number, h: number, end: "top" | "bottom" | "left" | "right", radius = 4): string {
  if (w <= 0 || h <= 0) return "";
  if (end === "top") {
    const r = Math.min(radius, w / 2, h);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  if (end === "bottom") {
    const r = Math.min(radius, w / 2, h);
    return `M${x},${y}H${x + w}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x + r}Q${x},${y + h} ${x},${y + h - r}Z`;
  }
  const r = Math.min(radius, h / 2, w);
  if (end === "right") {
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }
  return `M${x + w},${y}V${y + h}H${x + r}Q${x},${y + h} ${x},${y + h - r}V${y + r}Q${x},${y} ${x + r},${y}Z`;
}

/** Two short strokes across the axis at `x`, the usual sign for a stretch that is cut out (D214). */
export function cutMark(x: number, y: number): string {
  return `M${x - 4},${y + 4}l4,-8M${x},${y + 4}l4,-8`;
}

/** Label every nth category so labels keep at least `minGap` px apart. */
export function labelEvery(count: number, length: number, minGap = 48): number {
  if (!(count > 0) || !Number.isFinite(length)) return 1;
  const fits = Math.max(1, Math.floor(length / minGap));
  return Math.max(1, Math.ceil(count / fits));
}

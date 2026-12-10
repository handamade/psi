/** D171 — the size rules of a Split, as pure functions. A size is the first
 * pane's whole percent of the split, 0–100. */
export interface SplitLimits {
  firstMin: number;
  secondMin: number;
  firstCollapsible: boolean;
  secondCollapsible: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The handle's lowest and highest values: a collapsible pane's end is reachable. */
export function sizeRange(l: SplitLimits): [number, number] {
  return [l.firstCollapsible ? 0 : l.firstMin, l.secondCollapsible ? 100 : 100 - l.secondMin];
}

export function collapsedPane(size: number, l: SplitLimits): "first" | "second" | null {
  if (l.firstCollapsible && size === 0) return "first";
  if (l.secondCollapsible && size === 100) return "second";
  return null;
}

/** A size from a drag or from the app. Below half a collapsible pane's minimum
 * it snaps shut; otherwise both minimums hold. */
export function resolveSize(raw: number, l: SplitLimits): number {
  const v = Math.round(raw);
  if (l.firstCollapsible && v < l.firstMin / 2) return 0;
  if (l.secondCollapsible && v > 100 - l.secondMin / 2) return 100;
  return clamp(v, l.firstMin, 100 - l.secondMin);
}

/** An arrow press. At a collapsible minimum, one more press toward the pane
 * collapses it; out of a collapsed pane, the first press opens it at its minimum. */
export function stepSize(size: number, delta: number, l: SplitLimits): number {
  const lo = l.firstMin;
  const hi = 100 - l.secondMin;
  const shut = collapsedPane(size, l);
  if (shut === "first") return delta > 0 ? lo : 0;
  if (shut === "second") return delta < 0 ? hi : 100;
  if (delta < 0 && size <= lo) return l.firstCollapsible ? 0 : lo;
  if (delta > 0 && size >= hi) return l.secondCollapsible ? 100 : hi;
  return clamp(size + delta, lo, hi);
}

/** The pane Enter collapses: the first when both can. */
export function collapseTarget(l: SplitLimits): "first" | "second" | null {
  if (l.firstCollapsible) return "first";
  if (l.secondCollapsible) return "second";
  return null;
}

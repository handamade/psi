/** D171 — the size rules of a Split, as pure functions. A size is the first
 * pane's whole percent of the split, 0–100. */
export interface SplitLimits {
  firstMin: number;
  secondMin: number;
  firstCollapsible: boolean;
  secondCollapsible: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A pane's minimum as the handle can use it: whole percent, 0–50, default 10. */
export const cleanMin = (v: number | undefined) => (v == null || Number.isNaN(v) ? 10 : clamp(Math.round(v), 0, 50));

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
 * collapses it; out of a collapsed pane, the first press opens it at its
 * minimum, or, when that minimum is 0, by the step pressed (at 0 it would stay
 * shut). */
export function stepSize(size: number, delta: number, l: SplitLimits): number {
  const lo = l.firstMin;
  const hi = 100 - l.secondMin;
  const step = Math.abs(delta);
  const shut = collapsedPane(size, l);
  if (shut === "first") return delta > 0 ? clamp(lo > 0 ? lo : step, lo, hi) : 0;
  if (shut === "second") return delta < 0 ? clamp(l.secondMin > 0 ? hi : 100 - step, lo, hi) : 100;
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

/** The size Enter restores a collapsed pane to: the last open size, held within
 * both minimums as they are now; with none, or one that would still be shut,
 * where an arrow press out of the collapsed end would go. */
export function restoreSize(last: number | null, target: "first" | "second", l: SplitLimits): number {
  const fallback = target === "first" ? stepSize(0, 2, l) : stepSize(100, -2, l);
  if (last == null) return fallback;
  const open = clamp(Math.round(last), l.firstMin, 100 - l.secondMin);
  return collapsedPane(open, l) ? fallback : open;
}

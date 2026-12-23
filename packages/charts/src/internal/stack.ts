export interface Segment {
  key: string;
  value: number;
  /** Where the segment starts and ends, in data units, measured from zero. */
  start: number;
  end: number;
  /** The last segment on its side of zero: it carries the rounded end and no gap. */
  outermost: boolean;
}

/** Stacks one category's values in order: positives away from zero one way, negatives the other. Missing, zero and not finite values take no segment. */
export function stackRow(values: { key: string; value: number | null }[]): Segment[] {
  let up = 0;
  let down = 0;
  const out: Segment[] = [];
  for (const { key, value } of values) {
    if (value === null || value === 0 || !Number.isFinite(value)) continue;
    if (value > 0) {
      out.push({ key, value, start: up, end: up + value, outermost: false });
      up += value;
    } else {
      out.push({ key, value, start: down, end: down + value, outermost: false });
      down += value;
    }
  }
  let upDone = false;
  let downDone = false;
  for (let i = out.length - 1; i >= 0; i--) {
    const s = out[i]!;
    if (s.value > 0 && !upDone) {
      s.outermost = true;
      upDone = true;
    } else if (s.value < 0 && !downDone) {
      s.outermost = true;
      downDone = true;
    }
  }
  return out;
}

/** A segment's pixel span along the value axis, from p0 (its zero side) to p1. An inner segment gives up `gap` px at its far end, so the canvas shows between neighbours, but keeps 1px of itself (D187): a small value is still a value. Null when nothing is left to draw. */
export function segmentSpan(p0: number, p1: number, outermost: boolean, gap = 2): [number, number] | null {
  const length = Math.abs(p1 - p0);
  if (!(length > 0)) return null;
  const end = p0 + Math.sign(p1 - p0) * (outermost ? length : Math.max(length - gap, Math.min(length, 1)));
  return [Math.min(p0, end), Math.max(p0, end)];
}

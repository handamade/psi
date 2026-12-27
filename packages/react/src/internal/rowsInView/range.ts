/** D221: which rows of a long list are drawn. Every row has one height, so a place
 * and a distance are the same thing. */

/** Rows drawn past the view on either side, so that a quick scroll meets rows and
 * not an empty space. */
export const OVERSCAN = 6;

/** From `first` up to, not including, `last`. */
export interface RowRange {
  first: number;
  last: number;
}

export interface ListView {
  /** px from the start of the list to the start of what is seen of it. */
  top: number;
  /** px of what is seen. */
  height: number;
  /** px of one row. */
  size: number;
  count: number;
}

const clamp = (value: number, most: number): number => Math.min(most, Math.max(0, value));

/** The rows to draw, or `was`, the same object, while that still covers the view and
 * half of the rows past it. */
export function rangeInView({ top, height, size, count }: ListView, was?: RowRange, overscan = OVERSCAN): RowRange {
  const spare = Math.floor(overscan / 2);
  const first = clamp(Math.floor(top / size), count);
  const last = clamp(Math.ceil((top + height) / size), count);
  if (
    was &&
    was.first <= Math.max(0, first - spare) &&
    was.last >= Math.min(count, last + spare) &&
    was.last <= count &&
    was.last - was.first <= last - first + 2 * overscan + 1
  ) {
    return was;
  }
  return { first: Math.max(0, first - overscan), last: Math.min(count, last + overscan) };
}

/** The places to draw, in order: the range and `kept`, which stays wherever the view
 * is; -1 for none. */
export function placesToDraw({ first, last }: RowRange, kept: number, count: number): number[] {
  const places: number[] = [];
  const end = Math.min(last, count);
  if (kept >= 0 && kept < Math.min(first, count)) places.push(kept);
  for (let i = first; i < end; i++) places.push(i);
  if (kept >= last && kept < count) places.push(kept);
  return places;
}

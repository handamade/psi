/** The two ends of a mark along the row, in px from where the row starts. */
export interface Edges {
  start: number;
  end: number;
}

const between = (from: number, to: number, share: number) => from + (to - from) * share;

/** Every place of a mark on its way (D230). `samples` are the easing's values, evenly
 * spread over its time. The spring passes its target by 4%, which is 24px on a way of
 * 600: past the first or the last item there is no room for it, so there the mark
 * gets narrower for a moment instead. */
export function wayOf(from: Edges, to: Edges, walls: Edges, samples: readonly number[]): Edges[] {
  return samples.map((share) => ({
    start: Math.max(walls.start, between(from.start, to.start, share)),
    end: Math.min(walls.end, between(from.end, to.end, share)),
  }));
}

/** Where on its way a mark is, at a share of its time from 0 to 1. */
export function at(way: readonly Edges[], time: number): Edges {
  const place = Math.min(Math.max(time, 0), 1) * (way.length - 1);
  const before = way[Math.floor(place)]!;
  const after = way[Math.ceil(place)]!;
  const share = place % 1;
  return { start: between(before.start, after.start, share), end: between(before.end, after.end, share) };
}

/** Whether a computed colour hides what is under it. */
export function isOpaque(color: string): boolean {
  if (color === "transparent") return false;
  const alpha = /^rgba\(.*,\s*([\d.]+)\)$/.exec(color)?.[1] ?? /\/\s*([\d.]+)\s*\)$/.exec(color)?.[1];
  return alpha === undefined || Number(alpha) >= 1;
}

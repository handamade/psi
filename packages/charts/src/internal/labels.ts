/** Moves labels so neighbours sit at least `gap` apart inside [min, max], keeping their order by wanted position. Returns positions in the input order, or null when they cannot fit. */
export function spreadLabels(wanted: number[], gap: number, min: number, max: number): number[] | null {
  const n = wanted.length;
  if (n === 0) return [];
  if (!((n - 1) * gap <= max - min) || !wanted.every(Number.isFinite)) return null;
  const order = wanted.map((w, i) => ({ w, i })).sort((a, b) => a.w - b.w || a.i - b.i);
  const pos = order.map((o) => Math.min(max, Math.max(min, o.w)));
  for (let k = 1; k < n; k++) pos[k] = Math.max(pos[k]!, pos[k - 1]! + gap);
  if (pos[n - 1]! > max) {
    pos[n - 1] = max;
    for (let k = n - 2; k >= 0; k--) pos[k] = Math.min(pos[k]!, pos[k + 1]! - gap);
  }
  const out = new Array<number>(n);
  order.forEach((o, k) => (out[o.i] = pos[k]!));
  return out;
}

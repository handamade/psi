/** A contrast ratio's position on a log track from `min` to `max`, clamped to 0..1. */
export function logPos(ratio: number, min: number, max: number): number {
  const t = (Math.log(ratio) - Math.log(min)) / (Math.log(max) - Math.log(min));
  return Math.min(1, Math.max(0, t));
}

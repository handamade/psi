/** A damped spring from rest at 0 to a target of 1, of mass 1 (D229). */
export interface SpringParams {
  stiffness: number;
  damping: number;
}

export interface SpringCurve {
  /** CSS `linear(...)`, sampled evenly over the time it takes to settle. */
  easing: string;
  /** The first ms after which the spring stays within EPSILON of its target. */
  settleMs: number;
  /** How far it passes its target, as a share of the way: 0.04 is 4%. */
  overshoot: number;
}

/** 0.5% of the way: under a tenth of a pixel on a Switch. */
const EPSILON = 0.005;
const MAX_MS = 2000;
/** Straight pieces in the curve: with 40 it is within 0.4% of the spring,
 * bar the last, which closes the EPSILON that is left. */
const PIECES = 40;

/** Where the spring is after `t` seconds, 0 at the start and 1 at its target. */
export function springPosition({ stiffness, damping }: SpringParams, t: number): number {
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  if (Math.abs(zeta - 1) < 1e-6) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -w0 * (zeta - s);
  const r2 = -w0 * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/** The spring as a CSS easing. Pair it with a duration near `settleMs`. */
export function springToLinear(params: SpringParams): SpringCurve {
  if (!(params.stiffness > 0 && params.damping > 0)) {
    throw new Error("A spring needs a stiffness and a damping above 0.");
  }
  let settleMs = 0;
  let peak = 0;
  for (let ms = 0; ms <= MAX_MS; ms++) {
    const x = springPosition(params, ms / 1000);
    peak = Math.max(peak, x);
    if (Math.abs(1 - x) >= EPSILON) settleMs = ms + 1;
  }
  if (settleMs > MAX_MS) throw new Error(`This spring does not settle within ${MAX_MS}ms: give it more damping.`);
  const stops = Array.from({ length: PIECES + 1 }, (_, i) =>
    i === PIECES ? 1 : Number(springPosition(params, (settleMs * i) / PIECES / 1000).toFixed(4)));
  return { easing: `linear(${stops.join(", ")})`, settleMs, overshoot: Math.max(0, peak - 1) };
}

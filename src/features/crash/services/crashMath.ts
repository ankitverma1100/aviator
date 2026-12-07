export const HOUSE_EDGE = 0.01;

/** Crash point for a uniform random r in [0,1): 1% instant crash, otherwise ~ (1-edge)/(1-r). */
export function crashPointFromRandom(r: number): number {
  if (r < HOUSE_EDGE) return 1;
  // +1e-9 absorbs float error (1 - 0.99 is not exactly 0.01) before flooring to cents.
  return Math.max(1, Math.floor((100 * (1 - HOUSE_EDGE)) / (1 - r) + 1e-9) / 100);
}

/** Multiplier after `ms` of flight: 2x at ~11.5s, 10x at ~38s. */
export function multiplierAt(ms: number): number {
  return Math.floor(Math.exp(0.00006 * ms) * 100) / 100;
}

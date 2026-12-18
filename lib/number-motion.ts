/**
 * Exponential ease-out curve matching CSS `cubic-bezier(0.16, 1, 0.3, 1)` feel.
 * Clamps `t` to `[0, 1]` and guarantees exact `0` and `1` endpoints.
 */
export function easeOutExpo(t: number): number {
  if (Number.isNaN(t) || t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
}

/**
 * Interpolate between two numbers using `easeOutExpo` and round to an integer.
 * Clamps `progress` to `[0, 1]` and normalizes `-0` to `0`.
 */
export function interpolateNumber(from: number, to: number, progress: number): number {
  let rounded: number;
  if (Number.isNaN(progress) || progress <= 0) {
    rounded = Math.round(from);
  } else if (progress >= 1) {
    rounded = Math.round(to);
  } else {
    rounded = Math.round(from + (to - from) * easeOutExpo(progress));
  }
  return rounded === 0 ? 0 : rounded;
}

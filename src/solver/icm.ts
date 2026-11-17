/** Exact subset dynamic programming within the ICM model; all remaining field stacks must be supplied. */
export function icmEquities(stacks: readonly number[], payouts: readonly number[]): number[] {
  const n = stacks.length;
  if (!n || n > 16 || stacks.some(v => !Number.isFinite(v) || v <= 0) || !Number.isFinite(stacks.reduce((a, b) => a + b, 0))) throw new Error('Exact ICM requires 1–16 positive remaining field stacks. Eliminated-player prizes need separate settlement.');
  if (payouts.length > n || payouts.some((p, i) => !Number.isFinite(p) || p < 0 || (i > 0 && p > payouts[i - 1]))) throw new Error('Payouts must be nonnegative, descending, and no longer than the field.');
  const size = 1 << n, remaining = new Float64Array(size), probability = new Float64Array(size), equities = new Array<number>(n).fill(0);
  const scale = Math.max(...stacks), normalized = stacks.map(v => v / scale);
  if (normalized.some(v => v === 0)) throw new Error('Stack dynamic range exceeds floating-point precision.');
  remaining[0] = normalized.reduce((a, b) => a + b, 0); probability[0] = 1;
  for (let mask = 1; mask < size; mask++) {
    // Sum unselected stacks directly rather than subtracting nearly equal floating-point totals.
    remaining[mask] = normalized.reduce((s, v, i) => mask & (1 << i) ? s : s + v, 0);
  }
  for (let mask = 0; mask < size; mask++) {
    let count = 0, bits = mask; while (bits) { bits &= bits - 1; count++; }
    if (count >= payouts.length || probability[mask] === 0) continue;
    for (let p = 0; p < n; p++) if (!(mask & (1 << p))) {
      const chance = probability[mask] * normalized[p] / remaining[mask];
      equities[p] += chance * payouts[count];
      probability[mask | (1 << p)] += chance;
    }
  }
  return equities;
}

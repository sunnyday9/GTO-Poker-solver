import type { EarlierPosition } from './contract';
import { compileEarlier, evaluateEarlier } from './reference';
import { freezePracticePolicy } from './contestant';

export function compareEarlier(position: EarlierPosition, seed: number, perSeedMs: number) {
  const started = performance.now();
  try {
    const reference = compileEarlier(position), candidate = freezePracticePolicy(position, reference, seed);
    const independent = evaluateEarlier(reference, candidate.policy);
    if (performance.now() - started > perSeedMs) throw new Error('Per-case/seed resource deadline exceeded.');
    return { id: position.id, seed, status: independent.status, correctnessGate: candidate.correctnessGate && independent.reasons.length === 0,
      completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', measurement: reference.measurement,
      referenceHash: reference.referenceHash, gameHash: reference.gameHash, policyHash: candidate.policyHash,
      units: reference.units, baseline: reference.baseline, startingPot: reference.startingPot, scales: reference.scales,
      independent, records: candidate.records, policy: candidate.policy, checkedTerminals: candidate.checkedTerminals, worlds: reference.worlds.length,
      exactActionGaps: Object.entries(independent.actionValues ?? {}).map(([informationSet, values]) => {
        const gap = values.call - values.fold;
        return { informationSet, callMinusFold: gap, interval95: [gap, gap], halfWidth: 0, method: 'exact declared finite-world expectation; no sampled value uncertainty',
          uncertaintyGate: reference.scales[0] > 0, preferredAction: Math.abs(gap) <= 1e-9 ? null : gap > 0 ? 'call' : 'fold' };
      }),
      elapsedMs: performance.now() - started };
  } catch (error) {
    return { id: position.id, seed, status: 'incomplete', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated',
      error: error instanceof Error ? error.message : String(error), elapsedMs: performance.now() - started,
      independent: undefined as ReturnType<typeof evaluateEarlier> | undefined };
  }
}

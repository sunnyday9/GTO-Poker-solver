import { compileMultiway } from './reference';
import { freezePracticePolicy } from './contestant';
import { evaluateEarlier } from '../independent-earlier-evaluation/profile';
import type { Position } from './reference';
import type { EarlierPolicy, ProfileGame, ProfileTree } from '../independent-earlier-evaluation/contract';
export function compareMultiway(position: Position, seed: number) {
  const reference = compileMultiway(position), frozen = freezePracticePolicy(reference, seed), evaluation = evaluateEarlier(reference, frozen.policy);
  const gains = evaluation.gains, actionComparisons = finiteActionComparisons(reference, frozen.policy, position.bigBlind);
  return { id: position.id, seed, players: position.players, street: position.street, objective: position.objective, stackRegime: position.stackRegime,
    status: evaluation.status, correctnessGate: frozen.correctnessGate, measurement: reference.measurement, completeProfileGate: evaluation.completeProfileGate,
    qualityStatus: reference.measurement === 'complete-finite-profile' && evaluation.completeProfileGate === true ? 'restricted-profile-gate-passed' : reference.measurement === 'complete-finite-profile' ? 'restricted-profile-gate-failed' : 'conditional-only-unvalidated',
    independent: { value: evaluation.value, bestResponse: evaluation.bestResponse, gains, sumGains: gains?.reduce((a, b) => a + b, 0), normalizedGains: evaluation.normalizedGains, perPlayerGate: evaluation.perPlayerGate, actionValues: evaluation.actionValues },
    records: frozen.records, referenceHash: reference.referenceHash, policyHash: frozen.policyHash, units: reference.units, baseline: reference.baseline, scales: reference.scales, startingPot: reference.startingPot,
    actionComparisons,
    uncertainty: { exactReference: true, actionGapScope: 'Exact intervals conditional on frozen policy and declared finite model only; no production full-chance uncertainty claim.', actionGapGate: actionComparisons.every(row => row.status === 'available' && row.pairs.every(pair => pair.halfWidthGate)), policySampling: 'seed replication intervals reported across20independent frozen policies; single-seed action estimates are not confidence intervals' }, checkedTerminals: frozen.checkedTerminals };
}

/** Enumerated counterfactual action EVs against the frozen profile. No production
 * utility/transition code participates. Own prior actions are omitted from reach. */
export function finiteActionComparisons(game: ProfileGame, policy: EarlierPolicy, bigBlind: number) {
  const cache = new Map<ProfileTree, number[]>();
  const value = (tree: ProfileTree): number[] => {
    if ('utility' in tree) return tree.utility;
    const old = cache.get(tree); if (old) return old;
    const result = Array(game.players).fill(0);
    for (const [action, child] of Object.entries(tree.actions)) value(child).forEach((u, i) => { result[i] += policy.distributions[tree.informationSet][action] * u; });
    cache.set(tree, result); return result;
  };
  const groups = new Map<string, { actor: number; mass: number; totals: Record<string, number> }>();
  const visit = (tree: ProfileTree, reach: number[]) => {
    if ('utility' in tree) return;
    const i = tree.actor, group = groups.get(tree.informationSet) ?? { actor: i, mass: 0, totals: Object.fromEntries(Object.keys(tree.actions).map(a => [a, 0])) };
    group.mass += reach[i];
    for (const [action, child] of Object.entries(tree.actions)) {
      group.totals[action] += reach[i] * value(child)[i];
      visit(child, reach.map((r, target) => r * (target === i ? 1 : policy.distributions[tree.informationSet][action])));
    }
    groups.set(tree.informationSet, group);
  };
  game.worlds.forEach(world => visit(world.root, Array(game.players).fill(world.probability)));
  return [...groups].map(([informationSet, group]) => {
    const scale = game.scales[group.actor], halfWidthLimit = game.objective === 'chip-ev' ? Math.max(0.01 * bigBlind, 0.005 * game.startingPot) : 0.005 * scale;
    const actions = Object.keys(group.totals), actionValues = Object.fromEntries(actions.map(a => [a, group.mass > 0 ? group.totals[a] / group.mass : null]));
    const pairs = actions.flatMap((first, index) => actions.slice(index + 1).map(second => {
      const gap = group.mass > 0 ? actionValues[first]! - actionValues[second]! : null;
      return { first, second, gap, interval95: gap === null ? null : [gap, gap], halfWidth: gap === null ? null : 0, halfWidthLimit,
        halfWidthGate: gap !== null && Number.isFinite(halfWidthLimit) && halfWidthLimit > 0,
        conclusion: gap === null || Math.abs(gap) <= 1e-9 ? 'unresolved' : gap > 0 ? 'first-higher-in-declared-finite-model' : 'second-higher-in-declared-finite-model' };
    }));
    return { informationSet, actor: group.actor, status: group.mass > 0 ? 'available' : 'counterfactual-reach-zero', units: game.units, baseline: game.baseline, scale, startingPot: game.startingPot,
      counterfactualReach: group.mass, actionValues, pairs, intervalMethod: 'Exact finite-model enumeration conditional on frozen seeded policy; simultaneous coverage1 for enumerated expectations, not actual production full-chance uncertainty.' };
  });
}

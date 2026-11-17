import { evaluateExact } from './exact';
import type { ExactResult, Reference, Policy, Tree } from './contract';
import { compileRiver, digest } from './river-reference';
import { shippedPolicy } from './contestant';
import type { RiverPosition } from './fixtures';

export const referenceProvenance = { origin: 'Locally authored independent five-card subset ranking, finite river transitions, integer settlement, information-set best response', version: 'independent-river-v1', license: 'CC0-1.0' };
export function compareRiver(position: RiverPosition, budget: { iterations: number; perCaseMs: number }, variant: 'baseline' | 'candidate' = 'candidate') {
  const started = performance.now();
  try {
    const compiled = compileRiver(position.input);
    const reference: Reference = { ...referenceProvenance, gameHash: compiled.game.gameHash, complete: true, units: compiled.game.units, baseline: compiled.game.baseline };
    let referenceValue: number[] | undefined;
    if (position.analyticalValue) {
      // Singleton ranges disclose each hand. The literal worked-example policy
      // checks, calls ties/winners and folds losers at every counterfactual node.
      const distributions: Policy['distributions'] = {};
      const set = (tree: Tree) => {
        if ('utility' in tree) return;
        const actions = Object.keys(tree.actions);
        const chosen = actions.includes('check') ? 'check' : position.analyticalValue![tree.actor] >= -0.5 ? 'call' : 'fold';
        distributions[tree.informationSet] = Object.fromEntries(actions.map(action => [action, Number(action === chosen)]));
        Object.values(tree.actions).forEach(set);
      };
      compiled.game.worlds.forEach(world => set(world.root));
      const analytical = evaluateExact(compiled.game, { schema: 'independent.policy.v1', gameHash: compiled.game.gameHash, complete: true, distributions, provenance: position.notes }, reference, position.analyticalValue);
      if (!analytical.qualityGate || analytical.exploitability! > 1e-9) throw new Error('Analytical reference failed its literal equilibrium/value check.');
      referenceValue = analytical.value;
    }
    const candidate = shippedPolicy(position.input, compiled, budget.iterations, started + budget.perCaseMs, variant);
    const independent = evaluateExact(compiled.game, candidate.policy, reference, candidate.claimed.value);
    if (performance.now() - started > budget.perCaseMs) throw new Error('Independent evaluation per-case resource deadline exceeded.');
    return { id: position.id, method: position.method, status: independent.status, correctnessGate: independent.reasons.length === 0,
      qualityGate: independent.qualityGate, independent, referenceValue, fixtureHash: digest(position.input), referenceHash: compiled.referenceHash,
      policyHash: digest(candidate.policy), policyCompleteness: 'complete-including-production-uniform-fallback',
      rootActionFrequencies: Object.fromEntries(Object.entries(candidate.policy.distributions).filter(([key]) => (JSON.parse(key) as unknown[][])[0].length === 0)),
      fallbackInformationSets: candidate.fallbackInformationSets, checkedTerminals: candidate.checkedTerminals, worlds: compiled.game.worlds.length,
      iterations: candidate.iterations, elapsedMs: performance.now() - started };
  } catch (error) {
    return { id: position.id, method: position.method, status: 'incomplete', correctnessGate: false, qualityGate: false,
      error: error instanceof Error ? error.message : String(error), elapsedMs: performance.now() - started,
      independent: undefined as ExactResult | undefined, referenceValue: undefined as number[] | undefined,
      policyCompleteness: 'unavailable' };
  }
}

import { describe, expect, it } from 'vitest';
import { evaluateExact } from '../scripts/independent-evaluation/exact';
import type { FiniteGame, Policy, Reference } from '../scripts/independent-evaluation/contract';
import { heldOutPositions, developmentPositions } from '../scripts/independent-evaluation/fixtures';
import { compareRiver } from '../scripts/independent-evaluation/compare';
import { compileRiver } from '../scripts/independent-evaluation/river-reference';

const hiddenCoin: FiniteGame = {
  schema: 'independent.finite-game.v1', players: 2, gameHash: 'hidden-coin', objective: 'chip-ev', units: 'chips',
  baseline: 'final-stack-minus-starting-stack-minus-equal-initial-pot-share', scale: 100,
  worlds: [1, -1].map(outcome => ({ probability: 0.5, root: { actor: 0, informationSet: 'same-observation',
    actions: { heads: { utility: [outcome, -outcome] }, tails: { utility: [-outcome, outcome] } } } })),
};
const coinPolicy: Policy = { schema: 'independent.policy.v1', gameHash: 'hidden-coin', complete: true,
  distributions: { 'same-observation': { heads: 0.5, tails: 0.5 } }, provenance: 'literal worked example' };
const coinReference: Reference = { gameHash: hiddenCoin.gameHash, complete: true, units: 'chips', baseline: hiddenCoin.baseline,
  origin: 'two hidden equiprobable coin states; actor observes neither', version: '1', license: 'CC0-1.0' };

describe('independent finite-game evaluation at the portable policy contract', () => {
  it('cannot choose a different best response for hidden worlds with the same observation', () => {
    const result = evaluateExact(hiddenCoin, coinPolicy, coinReference);
    expect(result.status).toBe('evaluated');
    expect(result.value).toEqual([0, 0]);
    expect(result.bestResponse).toEqual([0, 0]);
    expect(result.exploitability).toBe(0);
  });

  it('excludes partial references, unknown baselines and mismatched games from numeric gates', () => {
    for (const change of [{ complete: false }, { baseline: 'unknown' }, { gameHash: 'different-tree' }]) {
      const result = evaluateExact(hiddenCoin, coinPolicy, { ...coinReference, ...change });
      expect(result.status).toBe('unsupported');
      expect(result.exploitability).toBeUndefined();
    }
    expect(evaluateExact(hiddenCoin, { ...coinPolicy, complete: false }, coinReference).status).toBe('unsupported');
  });

  it('rejects missing zero-reach continuations and malformed probabilities instead of manufacturing policy', () => {
    const zeroReach: FiniteGame = { ...hiddenCoin, worlds: [{ probability: 1, root: { actor: 0, informationSet: 'root', actions: {
      stop: { utility: [0, 0] }, continue: { actor: 1, informationSet: 'unreached-response', actions: { left: { utility: [1, -1] }, right: { utility: [-1, 1] } } },
    } } }] };
    expect(() => evaluateExact(zeroReach, { ...coinPolicy, distributions: { root: { stop: 1, continue: 0 } } }, coinReference)).toThrow('Missing counterfactual policy: unreached-response');
    expect(() => evaluateExact(hiddenCoin, { ...coinPolicy, distributions: { 'same-observation': { heads: 1, tails: 1 } } }, coinReference)).toThrow('Malformed');
    expect(evaluateExact(hiddenCoin, coinPolicy, coinReference, [99, -99]).qualityGate).toBe(false);
  });

  it('conditions weighted joint ranges on blockers using literal compatible-world probabilities', () => {
    const compiled = compileRiver(heldOutPositions.find(position => position.id === 'enumerated-blocked-overlap')!.input);
    expect(compiled.game.worlds).toHaveLength(3);
    expect(compiled.game.worlds[0].probability).toBeCloseTo(50 / 101, 14);
    expect(compiled.game.worlds[1].probability).toBeCloseTo(21 / 101, 14);
    expect(compiled.game.worlds[2].probability).toBeCloseTo(30 / 101, 14);
  });

  it('has eight distinct held-out river positions and separate development inputs', () => {
    expect(heldOutPositions).toHaveLength(8);
    expect(heldOutPositions.filter(position => position.method === 'analytical')).toHaveLength(4);
    expect(heldOutPositions.filter(position => position.method === 'enumeration')).toHaveLength(4);
    const development = developmentPositions.map(position => JSON.stringify(position.input));
    expect(heldOutPositions.every(position => !development.includes(JSON.stringify(position.input)))).toBe(true);
  });

  it('describes the asymmetric known winner as out of position because that player acts first', () => {
    const position = heldOutPositions.find(position => position.id === 'analytical-oop-nuts-asymmetric');
    expect(position).toBeDefined();
    const root = compileRiver(position!.input).game.worlds[0].root;
    expect('actor' in root && root.actor).toBe(1);
    expect(position!.analyticalValue).toEqual([-60, 60]);
    expect(position!.notes).toContain('out of position');
  });

  it('detects a deliberately exploitable policy in a literal mixed-choice game', () => {
    const pennies: FiniteGame = { ...hiddenCoin, gameHash: 'matching-pennies', worlds: [{ probability: 1, root: {
      actor: 0, informationSet: 'first', actions: {
        heads: { actor: 1, informationSet: 'second-does-not-observe-first', actions: { heads: { utility: [100, -100] }, tails: { utility: [-100, 100] } } },
        tails: { actor: 1, informationSet: 'second-does-not-observe-first', actions: { heads: { utility: [-100, 100] }, tails: { utility: [100, -100] } } },
      },
    } }] };
    const reference = { ...coinReference, gameHash: pennies.gameHash };
    const mixed: Policy = { ...coinPolicy, gameHash: pennies.gameHash, distributions: { first: { heads: 0.5, tails: 0.5 }, 'second-does-not-observe-first': { heads: 0.5, tails: 0.5 } } };
    expect(evaluateExact(pennies, mixed, reference).exploitability).toBe(0);
    const wrong = { ...mixed, distributions: { first: { heads: 1, tails: 0 }, 'second-does-not-observe-first': { heads: 1, tails: 0 } } };
    const result = evaluateExact(pennies, wrong, reference);
    expect(result.exploitability).toBe(100);
    expect(result.qualityGate).toBe(false);
  });

  it('compares shipped complete river policies with independent accounting including unreachable continuations', () => {
    const result = compareRiver(developmentPositions[0], { iterations: 100, perCaseMs: 10_000 });
    expect(result.status).toBe('evaluated');
    expect(result.correctnessGate).toBe(true);
    expect(result.referenceValue).toEqual([50, -50]);
    expect(result.policyCompleteness).toBe('complete-including-production-uniform-fallback');
    expect(result.independent?.claimedValueError).toBeLessThanOrEqual(1e-9);
  });
});

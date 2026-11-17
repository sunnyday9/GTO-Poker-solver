import { describe, expect, it } from 'vitest';
import { compileEarlier, evaluateEarlier } from '../scripts/independent-earlier-evaluation/reference';
import { developmentPositions, heldOutPositions } from '../scripts/independent-earlier-evaluation/fixtures';
import { freezePracticePolicy, queryFor } from '../scripts/independent-earlier-evaluation/contestant';
import { negativeControls } from '../scripts/independent-earlier-evaluation/controls';

describe('independent earlier-street conditional practice evaluation', () => {
  it('accounts for the literal all-in win and fold in chips from the original hand stack baseline', () => {
    const position = developmentPositions[0], reference = compileEarlier(position);
    expect(reference.startingPot).toBe(12);
    expect(reference.worlds[0].actions.fold.stacks).toEqual([8, 12]);
    expect(reference.worlds[0].actions.fold.utility).toEqual([-2, 2]);
    expect(reference.worlds[0].actions.call.stacks).toEqual([20, 0]);
    expect(reference.worlds[0].actions.call.utility).toEqual([10, -10]);
  });

  it('has eight distinct held-out inputs across all earlier streets and both objectives', () => {
    expect(heldOutPositions).toHaveLength(8);
    expect(heldOutPositions.filter(position => position.objective === 'chip-ev')).toHaveLength(4);
    expect(heldOutPositions.filter(position => position.objective === 'icm')).toHaveLength(4);
    expect(new Set(heldOutPositions.map(position => position.street))).toEqual(new Set(['preflop', 'flop', 'turn']));
    expect(heldOutPositions.every(position => !developmentPositions.some(dev => JSON.stringify(dev) === JSON.stringify(position)))).toBe(true);
  });

  it('shares a response across hidden future worlds and detects a deliberately bad response', () => {
    const position = developmentPositions[0], reference = compileEarlier(position);
    const key = reference.worlds[0].informationSet;
    const result = evaluateEarlier(reference, { gameHash: reference.gameHash, complete: true, provenance: 'literal always-fold control', distributions: { [key]: { fold: 1, call: 0 } } });
    expect(result.status).toBe('evaluated');
    expect(result.gains).toEqual([12, 0]);
    expect(result.perPlayerGate).toEqual([false, true]);
    expect(result.measurement).toBe('conditional-to-fixed-public-all-in-prefix');
  });

  it('calls the shipped practice policy at its default budget and freezes a complete conditional response', () => {
    const position = developmentPositions[0], reference = compileEarlier(position);
    const frozen = freezePracticePolicy(position, reference, 1009);
    expect(frozen.policy.complete).toBe(true);
    expect(frozen.records[0].record.engine).toBe('outcome-cfr-abstract-v1');
    expect(frozen.records[0].record.passes).toBe(32);
    expect(frozen.correctnessGate).toBe(true);
    expect(evaluateEarlier(reference, frozen.policy).completeProfileGate).toBe('not-evaluated');
  });

  it('does not put hidden future runouts or the realized opponent hand into an actor query', () => {
    const position = developmentPositions[0];
    const first = queryFor(position, 'AdAh', 1009);
    const changedFuture = { ...position, runouts: [{ cards: ['9c'], weight: 1 }] };
    expect(queryFor(changedFuture, 'AdAh', 1009)).toEqual(first);
    expect(Object.keys(first).sort()).toEqual(['belief', 'identity', 'model', 'objective', 'own', 'payouts', 'pending', 'seed']);
    expect(first.model.board).toEqual(['2c', '5d', '8h', 'Js']);
  });

  it('independently values the literal heads-up ICM win, fold and zero prize scale', () => {
    const reference = compileEarlier({ ...developmentPositions[0], objective: 'icm' });
    expect(reference.initialEquity).toEqual([70, 70]);
    expect(reference.worlds[0].actions.fold.utility).toEqual([-6, 6]);
    expect(reference.worlds[0].actions.call.utility).toEqual([30, -30]);
    const zero = compileEarlier({ ...developmentPositions[0], objective: 'icm', payouts: [0, 0] });
    const result = evaluateEarlier(zero, { gameHash: zero.gameHash, complete: true, provenance: 'zero scale control', distributions: { [zero.worlds[0].informationSet]: { fold: 0, call: 1 } } });
    expect(result.normalizedGains).toEqual([null, null]);
    expect(result.perPlayerGate).toEqual([null, null]);
  });

  it('cannot choose a response after seeing a hidden future winner', () => {
    const reference = compileEarlier({ ...developmentPositions[0], runouts: [{ cards: ['Ac'], weight: 1 }, { cards: ['Kc'], weight: 1 }] });
    expect(new Set(reference.worlds.map(world => world.informationSet)).size).toBe(1);
    const result = evaluateEarlier(reference, { gameHash: reference.gameHash, complete: true, provenance: 'literal fold', distributions: { [reference.worlds[0].informationSet]: { fold: 1, call: 0 } } });
    expect(result.bestResponse).toEqual([0, 2]);
    expect(result.gains).toEqual([2, 0]);
  });

  it('rejects missing policies even after a zero-frequency action in a reusable multi-decision tree', () => {
    const reference = compileEarlier(developmentPositions[0]);
    const root = { actor: 0, informationSet: 'first', actions: { stop: { utility: [0, 0] }, continue: { actor: 1, informationSet: 'unreached', actions: { left: { utility: [1, -1] }, right: { utility: [-1, 1] } } } } };
    expect(() => evaluateEarlier({ ...reference, worlds: [{ probability: 1, root }], measurement: 'complete-finite-profile' },
      { gameHash: reference.gameHash, complete: true, provenance: 'incomplete control', distributions: { first: { stop: 1, continue: 0 } } })).toThrow('Missing counterfactual policy: unreached');
  });

  it('evaluates a complete two-decision finite profile without observing the other private choice', () => {
    const reference = compileEarlier(developmentPositions[0]);
    const root = { actor: 0, informationSet: 'first', actions: {
      heads: { actor: 1, informationSet: 'second-hidden-first', actions: { heads: { utility: [10, -10] }, tails: { utility: [-10, 10] } } },
      tails: { actor: 1, informationSet: 'second-hidden-first', actions: { heads: { utility: [-10, 10] }, tails: { utility: [10, -10] } } },
    } };
    const result = evaluateEarlier({ ...reference, worlds: [{ probability: 1, root }], measurement: 'complete-finite-profile' },
      { gameHash: reference.gameHash, complete: true, provenance: 'literal matching pennies', distributions: { first: { heads: 0.5, tails: 0.5 }, 'second-hidden-first': { heads: 0.5, tails: 0.5 } } });
    expect(result.value).toEqual([0, 0]);
    expect(result.gains).toEqual([0, 0]);
    expect(result.completeProfileGate).toBe(true);
  });

  it('detects wrong values/policies, incomplete references, unknown baselines and zero scales', () => {
    const controls = negativeControls();
    expect(controls.detected).toBe(true);
    expect(controls.mismatchedReference.gains).toBeUndefined();
    expect(controls.partialReference.gains).toBeUndefined();
    expect(controls.correct.completeProfileGate).toBe('not-evaluated');
  });
});

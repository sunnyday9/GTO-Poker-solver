import type { FiniteGame, Policy, Reference } from './contract';
import { evaluateExact } from './exact';

/** Literal 100-chip matching pennies: equilibrium value and exploitability are zero. */
export function negativeControls() {
  const game: FiniteGame = { schema: 'independent.finite-game.v1', players: 2, gameHash: 'literal-matching-pennies-v1', objective: 'chip-ev', units: 'chips',
    baseline: 'final-stack-minus-starting-stack-minus-equal-initial-pot-share', scale: 100, worlds: [{ probability: 1, root: {
      actor: 0, informationSet: 'first', actions: {
        heads: { actor: 1, informationSet: 'hidden-first-choice', actions: { heads: { utility: [100, -100] }, tails: { utility: [-100, 100] } } },
        tails: { actor: 1, informationSet: 'hidden-first-choice', actions: { heads: { utility: [-100, 100] }, tails: { utility: [100, -100] } } },
      },
    } }] };
  const reference: Reference = { gameHash: game.gameHash, complete: true, units: game.units, baseline: game.baseline, origin: 'literal matching pennies', version: '1', license: 'CC0-1.0' };
  const policy: Policy = { schema: 'independent.policy.v1', gameHash: game.gameHash, complete: true, provenance: 'literal fair coin at each information set',
    distributions: { first: { heads: 0.5, tails: 0.5 }, 'hidden-first-choice': { heads: 0.5, tails: 0.5 } } };
  const good = evaluateExact(game, policy, reference, [0, 0]);
  const wrong = evaluateExact(game, { ...policy, distributions: { first: { heads: 1, tails: 0 }, 'hidden-first-choice': { heads: 1, tails: 0 } } }, reference);
  const wrongValue = evaluateExact(game, policy, reference, [100, -100]);
  const mismatch = evaluateExact(game, policy, { ...reference, gameHash: 'different-game' });
  const partial = evaluateExact(game, policy, { ...reference, complete: false });
  const unknownBaseline = evaluateExact(game, policy, { ...reference, baseline: 'unknown' });
  const detected = good.exploitability === 0 && wrong.exploitability === 100 && !wrong.qualityGate && !wrongValue.qualityGate
    && mismatch.status === 'unsupported' && partial.status === 'unsupported' && unknownBaseline.status === 'unsupported';
  return { detected, good, deliberatelyWrongPolicy: wrong, deliberatelyWrongValue: wrongValue, mismatchedReference: mismatch, partialReference: partial, unknownBaseline };
}

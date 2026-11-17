import { compileProfile } from './reference';
import { developmentPosition } from './fixtures';
import { evaluateEarlier } from '../independent-earlier-evaluation/profile';
import type { EarlierPolicy } from '../independent-earlier-evaluation/contract';
export function controls() {
  const game = compileProfile(developmentPosition);
  const policy: EarlierPolicy = { gameHash: game.gameHash, complete: true, provenance: 'Literal check/fold negative control',
    distributions: Object.fromEntries([...game.informationSets].map(([key, info]) => [key, Object.fromEntries(info.actions.map((action, i) => [action, Number(i === 0)]))])) };
  const bad = evaluateEarlier(game, policy), wrongValue = evaluateEarlier(game, policy, [99, -99]);
  const mismatch = evaluateEarlier(game, { ...policy, gameHash: 'other' }), partial = evaluateEarlier(game, { ...policy, complete: false });
  const missing = structuredClone(policy), root = game.worlds[0].root;
  if ('utility' in root || 'utility' in root.actions['r:1']) throw new Error('Negative-control game must have a counterfactual second actor.');
  delete missing.distributions[root.actions['r:1'].informationSet];
  let zeroReachRejected = false; try { evaluateEarlier(game, missing); } catch { zeroReachRejected = true; }
  return { detected: bad.completeProfileGate === false && bad.gains!.some(gain => gain > 0) && wrongValue.reasons.length === 1
    && mismatch.status === 'unsupported' && partial.status === 'unsupported' && zeroReachRejected,
    deliberatelyBadCompleteProfile: bad, wrongValue, mismatchedReference: mismatch, partialProfile: partial, zeroReachRejected };
}

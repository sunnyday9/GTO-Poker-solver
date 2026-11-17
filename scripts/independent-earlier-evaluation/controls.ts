import { developmentPositions } from './fixtures';
import { compileEarlier, evaluateEarlier } from './reference';
import type { EarlierPolicy } from './contract';

export function negativeControls() {
  const reference = compileEarlier(developmentPositions[0]), key = reference.worlds[0].informationSet;
  const good: EarlierPolicy = { gameHash: reference.gameHash, complete: true, provenance: 'literal known winning call', distributions: { [key]: { fold: 0, call: 1 } } };
  const correct = evaluateEarlier(reference, good, [10, -10]);
  const wrongPolicy = evaluateEarlier(reference, { ...good, distributions: { [key]: { fold: 1, call: 0 } } });
  const wrongValue = evaluateEarlier(reference, good, [99, -99]);
  const mismatched = evaluateEarlier(reference, { ...good, gameHash: 'different' });
  const partial = evaluateEarlier({ ...reference, complete: false }, good);
  const unknownBaseline = evaluateEarlier({ ...reference, baseline: 'unknown' }, good);
  const zeroReference = compileEarlier({ ...developmentPositions[0], objective: 'icm', payouts: [0, 0] });
  const zeroScale = evaluateEarlier(zeroReference, { ...good, gameHash: zeroReference.gameHash });
  let missingPolicyRejected = false, malformedPolicyRejected = false;
  try { evaluateEarlier(reference, { ...good, distributions: {} }); } catch { missingPolicyRejected = true; }
  try { evaluateEarlier(reference, { ...good, distributions: { [key]: { fold: 1, call: 1 } } }); } catch { malformedPolicyRejected = true; }
  return { detected: correct.value?.[0] === 10 && wrongPolicy.gains?.[0] === 12 && wrongPolicy.perPlayerGate?.[0] === false
    && wrongValue.reasons.length === 1 && mismatched.status === 'unsupported' && partial.status === 'unsupported' && unknownBaseline.status === 'unsupported'
    && zeroScale.normalizedGains?.every(gain => gain === null) && missingPolicyRejected && malformedPolicyRejected,
    correct, deliberatelyWrongPolicy: wrongPolicy, deliberatelyWrongValue: wrongValue, mismatchedReference: mismatched, partialReference: partial, unknownBaseline, zeroScale,
    missingPolicyRejected, malformedPolicyRejected };
}

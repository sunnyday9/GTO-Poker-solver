import { expect,it } from 'vitest';
import { trainingSupport,trainingSupportMatrix,TRAINING_SCOPE } from '../src/practice/training-support';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
it('enforces the frozen rules-only candidate across every ordinary practice stratum',()=>{
 expect(trainingSupportMatrix).toHaveLength(64);
 for(const players of [2,3,4,5,6,7,8,9])for(const street of ['preflop','flop','turn','river'] as const)for(const objective of ['chip-ev','icm'] as const){
  expect(trainingSupport({players,street,objective,revision:'public-belief-response-v2'})).toMatchObject({mode:'experimental-rules',canGrade:false,canCompare:false,ordinaryReference:'missing'});
 }
 expect(TRAINING_SCOPE.policyRevision).toBe('shared-general-profile-v9');
});
it('binds the published scope to the actual strategy source and candidate manifest',()=>{
 const bytes=readFileSync('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');
 const candidate=JSON.parse(bytes.toString()) as {policySources:Record<string,string>;policySourceDigest:string};
 expect(createHash('sha256').update(JSON.stringify(candidate.policySources)).digest('hex')).toBe(TRAINING_SCOPE.policySourceDigest);
 expect(candidate.policySourceDigest).toBe(TRAINING_SCOPE.policySourceDigest);
 for(const [file,hash] of Object.entries(candidate.policySources))expect(createHash('sha256').update(readFileSync(file)).digest('hex'),file).toBe(hash);
 expect(createHash('sha256').update(bytes).digest('hex')).toBe(TRAINING_SCOPE.candidateManifestHash);
});
it('does not promote old, supplied, unknown or out-of-scope methods to validated training',()=>{
 for(const revision of ['outcome-cfr-abstract-v1','future-method','public-belief-response-v2'])expect(trainingSupport({players:6,street:'river',objective:'icm',revision,supplied:true}).canGrade).toBe(false);
 expect(trainingSupport({players:1,street:'river',objective:'chip-ev',revision:'public-belief-response-v2'}).reason).toBe('outside-scope');
});

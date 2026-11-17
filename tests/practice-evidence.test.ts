import { expect, it } from 'vitest';
import { practiceEvidence } from '../src/practice/evidence';
import type { PolicyRecord } from '../src/practice/session';
const policy:PolicyRecord={engine:'outcome-cfr-abstract-v1',revision:'public-belief-response-v2',objective:'chip-ev',episodes:400,passes:32,elapsedMs:500,rootVisits:200,rangeCoverage:1,fallback:0,quality:'unmeasured',distribution:[{id:'check',frequency:1}]};
it('never turns completion, samples or full coverage into reference/uncertainty evidence',()=>{
 expect(practiceEvidence(policy)).toMatchObject({status:'insufficient',canGrade:false,reasons:['missing-reference','missing-uncertainty','unvalidated-stratum'],provenance:'local'});
 expect(practiceEvidence({...policy,fallback:.9}).reasons).toContain('high-fallback');
 expect(practiceEvidence({...policy,fallback:.899}).reasons).not.toContain('high-fallback');
 expect(practiceEvidence({...policy,fallback:.899}).canGrade).toBe(false);
});
it('preserves supplied old method and missing human/failed-response evidence',()=>{
 expect(practiceEvidence({...policy,revision:undefined,supplied:true})).toMatchObject({canGrade:false,provenance:'supplied',method:'outcome-cfr-abstract-v1'});
 expect(practiceEvidence()).toMatchObject({canGrade:false,provenance:'none',reasons:['no-policy','missing-reference','missing-uncertainty','unvalidated-stratum']});
});

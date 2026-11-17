import type { PolicyRecord } from './session';
import { TRAINING_SCOPE } from './training-support';
export type PracticeEvidenceReason='no-policy'|'high-fallback'|'missing-reference'|'missing-uncertainty'|'unvalidated-stratum';
/** Shipped records contain diagnostics, never an independently certified quality stratum. */
export function practiceEvidence(record?:PolicyRecord):{status:'insufficient';canGrade:false;reasons:PracticeEvidenceReason[];provenance:'local'|'supplied'|'none';method:string} {
 const reasons:PracticeEvidenceReason[]=[];
 if(!record)reasons.push('no-policy');
 if(record&&record.fallback>=.9)reasons.push('high-fallback');
 reasons.push('missing-reference','missing-uncertainty');
 if(!TRAINING_SCOPE.strategyGradingEnabled)reasons.push('unvalidated-stratum');
 return {status:'insufficient',canGrade:false,reasons,provenance:record?record.supplied?'supplied':'local':'none',method:record?.revision??record?.engine??'none'};
}

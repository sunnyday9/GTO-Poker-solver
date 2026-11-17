import { validateExercise, type Exercise } from './exercises';

export type CaseInput = string | number | boolean | null | readonly CaseInput[] | { readonly [key:string]:CaseInput };
/** inputs describes reasoning facts, using seat roles rather than display names; omit seeds and option order. */
export type FamilyCase = { semanticId:string; inputs:CaseInput; exercise:Exercise };
/** A finite, versioned authored bank. Seeds select cases; they never manufacture new identity. */
export type CaseFamily = {
 id:string; version:number; unitId:string; conceptId:string;
 availability:'finite'; cases:readonly FamilyCase[];
};
const idPattern=/^[a-z0-9-]{1,100}$/;
function canonical(value:CaseInput):string {
 if(value===null||typeof value==='string'||typeof value==='boolean')return JSON.stringify(value);
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Non-finite case input');return JSON.stringify(value);}
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(typeof value!=='object')throw Error('Invalid case input');
 return '{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}';
}
/** Reject duplicate reasoning inputs even when authored exercise ids or option order differ. */
export function defineCaseFamily(family:CaseFamily):CaseFamily {
 if(![family.id,family.unitId,family.conceptId].every(id=>idPattern.test(id))||!Number.isInteger(family.version)||family.version<1||family.availability!=='finite'||family.cases.length<2)throw Error('Invalid case family');
 const identities=new Set<string>(),inputs=new Set<string>(),ids=new Set<string>();
 for(const item of family.cases){
  validateExercise(item.exercise);
  if(!idPattern.test(item.semanticId)||identities.has(item.semanticId)||ids.has(item.exercise.id)||inputs.has(canonical(item.inputs)))throw Error('Duplicate case meaning');
  if(item.exercise.unitId!==family.unitId||item.exercise.conceptId!==family.conceptId||item.exercise.version!==family.version||item.exercise.role!=='assessment')throw Error('Case family contract mismatch');
  identities.add(item.semanticId);ids.add(item.exercise.id);inputs.add(canonical(item.inputs));
 }
 return family;
}
export function recoveryCasesFor(cases:readonly Exercise[],families:readonly CaseFamily[]):Exercise[] {
 return families.filter(f=>cases.some(e=>e.unitId===f.unitId&&e.conceptId===f.conceptId&&e.version===f.version)).flatMap(f=>f.cases.map(c=>c.exercise));
}

import { allUnits, courses, sources } from './academy';
import { relevantTerms } from './glossary';
import { clarityFor } from './clarity';
import { worksheetFor } from './worksheets';
import { learningExercises, recoveryFamilies } from './pilot-exercises';
import { appliedWorkshops } from './applied-workshops';
export const coverageManifest=allUnits.map(unit=>{
 const course=courses.find(c=>c.id===unit.courseId)!,pack=worksheetFor(unit.id)!,cases=learningExercises.filter(e=>e.unitId===unit.id);
 return {unitId:unit.id,title:unit.title,prerequisites:course.prerequisites,previousUnit:unit.week>1?course.units[unit.week-2].id:null,
  glossary:relevantTerms([...Object.values(unit.goal),...unit.teach.flatMap(v=>Object.values(v)),...cases.flatMap(e=>Object.values(e.prompt))]),
  coreInputs:pack.inputs,supportedExample:{inputs:unit.example,reasoning:clarityFor(unit.id)!.reasoning,solution:pack.satisfactory},
  rubric:pack.rubric,requiredWriting:pack.required,variants:cases.map(e=>({id:e.id,version:e.version,role:e.role,basis:e.basis,completeInputs:e.prompt})),
  reassessmentFamilies:recoveryFamilies.filter(f=>f.unitId===unit.id).map(f=>({id:f.id,version:f.version,conceptId:f.conceptId,availability:f.availability,cases:f.cases.map(c=>({id:c.exercise.id,semanticId:c.semanticId,inputs:c.inputs}))})),
  provenance:{authored:true,sources:course.sources.map(id=>({id,...sources[id]})),scope:clarityFor(unit.id)!.assumptions},
  languages:['en','zh-CN'],manualAnimation:{course:course.id,week:unit.week},
  optionalWorkshops:appliedWorkshops.filter(w=>w.unitId===unit.id).map(w=>({id:w.id,families:w.families.map(f=>({id:f.id,cases:f.cases.map(c=>c.id)}))})),
  verification:{contract:'tests/curriculum-rollout.test.ts',arithmetic:'tests/curriculum-rollout.test.ts',browser:'scripts/check-curriculum-rollout.mjs'}
 };
});

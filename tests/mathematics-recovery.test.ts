import { expect, it } from 'vitest';
import { mathematicsRecoveryFamilies } from '../src/tutorial/mathematics-recovery';
import { gradeExercise, validateExercise, type Response } from '../src/tutorial/exercises';
import { exerciseById, exercisesForUnit, learningExercises, selectCase } from '../src/tutorial/pilot-exercises';
import { coverageManifest } from '../src/tutorial/coverage-manifest';
import { recoveryCasesFor } from '../src/tutorial/case-families';
import { assistExercise, beginExercise, conceptEvidence, emptyLearning, recordAttempt } from '../src/tutorial/learning-records';
import { emptyAcademy, parseAcademy } from '../src/tutorial/academy-progress';
import { exportWorkbook, parseWorkbook, previewWorkbook } from '../src/tutorial/workbook';

const n=(value:string,unit:'BB'|'ratio'|'count'|'probability'='BB')=>({value,unit});
// Independently worked answers, written before the authored recovery bank.
const held:Record<string,Response[]>={
 '01':[{ev:n('1.6'),gain:n('.6')},{net:n('3'),ev:n('-.6')}],
 '02':[{call:n('.4'),fold:n('0'),hand:n('-2.6')},{call:n('8'),hand:n('1'),fold:n('-7')}],
 '03':[{q:n('1/5','probability'),lo:n('-3'),hi:n('3')},{q:n('4/17','probability'),lo:n('-1.2'),hi:n('2.2')}],
 '04':[{hit:n('8/15','probability'),miss:n('7/15','probability')},{hit:n('1/3','probability'),miss:n('2/3','probability')}],
 '05':[{mass:n('1/5','probability'),equity:n('.54','probability')},{mass:n('1/4','probability'),equity:n('1/4','probability')}],
 '06':[{mass:n('4','ratio'),bluff:n('.7','probability')},{mass:n('1.2','ratio'),bluff:n('1','probability')}],
 '07':[{value:n('1','count'),bluff:n('3','count'),q:n('3/4','probability')},{value:n('3','count'),bluff:n('2','count'),q:n('2/5','probability')}],
 '08':[{mass:n('6','ratio'),q:n('1/2','probability'),ev:n('6'),pot:n('24')},{mass:n('4.5','ratio'),q:n('1/3','probability'),ev:n('4'),pot:n('30')}],
 '09':[{ev:n('-1.2'),threshold:n('1/4','probability')},{ev:n('-.6'),threshold:n('3/7','probability')}],
 '10':[{fraction:n('1/5','probability'),ratio:n('1/4','ratio'),call:n('3/4','probability')},{bluffs:n('3','ratio'),fraction:n('1/4','probability'),call:n('2/3','probability')}],
 '11':[{count:n('3','count'),defense:n('.3','probability'),ev:n('.6')},{joint:n('.4','probability'),ev:n('0'),product:n('-1.5')}],
 '12':[{raw:n('8'),future:n('2.6'),ev:n('2.4')},{raw:n('6'),future:n('-1'),ev:n('3')}],
 '13':[{spr:n('3','ratio'),pot:n('36'),stack:n('24')},{spr:n('2.5','ratio'),pot:n('32'),stack:n('8')}],
 '14':[{expected:n('1.2','ratio'),checks:n('1/10','probability'),next:n('3/4','probability')},{expected:n('1.2','ratio'),checks:n('.16','probability'),next:n('.6','probability')}],
 '15':[{lo:n('-1.2'),hi:n('3.6'),mid:n('1.2')},{lo:n('-6'),hi:n('4'),average:n('-2.5')}],
 '16':[{mass:n('4','ratio'),q:n('.7','probability'),ev:n('9'),ratio:n('1/3','ratio')},{mass:n('4','ratio'),q:n('1/4','probability'),ev:n('0'),ratio:n('1/3','ratio')}],
};
it('grades changed three-branch and gross-receipt decisions against independently worked answers',()=>{
 const family=mathematicsRecoveryFamilies.find(f=>f.unitId==='mathematics-01')!;
 expect(family.cases).toHaveLength(2);
 for(const [i,item] of family.cases.entries())expect(gradeExercise(item.exercise,held['01'][i]).correct,item.semanticId).toBe(true);
});
it('lets all sixteen mathematics concepts recover after remediation without resetting core evidence',()=>{
 expect(mathematicsRecoveryFamilies).toHaveLength(16);
 expect(learningExercises).toHaveLength(392);
 for(const [week,answers] of Object.entries(held)){
  const unit=`mathematics-${week}`,core=learningExercises.filter(e=>e.unitId===unit),bank=[...core,...recoveryCasesFor(core,mathematicsRecoveryFamilies)];
  const assessments=core.filter(e=>e.role==='assessment');expect(assessments).toHaveLength(2);
  let state=emptyLearning();
  for(const [i,e] of assessments.entries()){
   const opened=beginExercise(state,e,`${unit}-old-${i}`,10+i,i);
   state=recordAttempt(i?assistExercise(opened.state,opened.session,'hint'):opened.state,e,opened.session,'',20+i).state;
  }
  expect(conceptEvidence(state,assessments[0].conceptId,1).passed).toBe(false);
  const guided=core.find(e=>e.role==='guided')!;
  state=beginExercise(state,guided,`${unit}-remediation`,30,0).state;
  for(let i=0;i<2;i++){
   const selected=selectCase(state,bank,'assessment',i);expect(selected.fresh,unit).toBe(true);
   const e=selected.exercise!;expect(e.id,unit).toContain('-recovery-');validateExercise(e);
   const answer=answers[Number(e.id.slice(-1))-1];expect(gradeExercise(e,answer).correct,e.id).toBe(true);
   const opened=beginExercise(state,e,`${unit}-new-${i}`,40+i,i);
   state=recordAttempt(opened.state,e,opened.session,answer,50+i).state;
  }
  expect(conceptEvidence(state,assessments[0].conceptId,1)).toMatchObject({passed:true,independentCases:2});
  expect(state.attempts.slice(0,2).every(a=>!a.grade.correct)).toBe(true);
  expect(selectCase(state,bank,'assessment',9).fresh).toBe(false);
  const repeated=selectCase(state,bank,'assessment',9).exercise!;
  const reopened=beginExercise(state,repeated,`${unit}-repeat`,60,9);
  const response=repeated.id.includes('-recovery-')?answers[Number(repeated.id.slice(-1))-1]:'';
  const result=recordAttempt(reopened.state,repeated,reopened.session,response,61);
  expect(result.attempt.exposedBefore).toBe(true);
  expect(conceptEvidence(result.state,assessments[0].conceptId,1).independentCases).toBe(2);
 }
});
it('publishes the finite mathematics inventory without changing core identities or hiding exhausted cases',()=>{
 const inventory=coverageManifest.filter(m=>m.unitId.startsWith('mathematics-'));
 expect(inventory).toHaveLength(16);
 for(const module of inventory){
  expect(module.reassessmentFamilies,module.unitId).toHaveLength(1);
  expect(module.reassessmentFamilies[0]).toMatchObject({availability:'finite',version:1});
  expect(module.reassessmentFamilies[0].cases).toHaveLength(2);
  expect(new Set(module.reassessmentFamilies[0].cases.map(c=>JSON.stringify(c.inputs))).size).toBe(2);
  expect(exercisesForUnit(module.unitId).filter(e=>e.role==='assessment')).toHaveLength(4);
 }
 for(const family of mathematicsRecoveryFamilies)for(const item of family.cases)expect(exerciseById(item.exercise.id)).toBe(item.exercise);
});
it('rejects a wrong numeric answer or requested unit in every authored field and supplies both language paths',()=>{
 for(const [week,answers] of Object.entries(held)){
  const family=mathematicsRecoveryFamilies.find(f=>f.unitId===`mathematics-${week}`)!;
  for(const [i,{exercise:e}] of family.cases.entries()){
   expect(e.kind).toBe('table');if(e.kind!=='table')throw Error('Expected a public table response');
   for(const text of [e.prompt,e.explanation,...e.hints]){expect(text.en.length).toBeGreaterThan(20);expect(text['zh-CN']).toMatch(/[\u3400-\u9fff]/);}
   for(const field of e.fields){
    const wrong=structuredClone(answers[i]) as Record<string,{value:string;unit:string}>;
    wrong[field.id].value='9999';expect(gradeExercise(e,wrong).correct,`${e.id}:${field.id}`).toBe(false);
    const wrongUnit=structuredClone(answers[i]) as Record<string,{value:string;unit:string}>;
    wrongUnit[field.id].unit='USD';expect(gradeExercise(e,wrongUnit).correct,`${e.id}:${field.id}:unit`).toBe(false);
   }
  }
 }
});
it('round trips recovery submissions and keeps imported or other-version responses outside current local checks',()=>{
 let state=emptyAcademy();
 const family=mathematicsRecoveryFamilies.find(f=>f.unitId==='mathematics-06')!;
 for(const [i,{exercise:e}] of family.cases.entries()){
  const opened=beginExercise(state,e,`portable-${i}`,10+i,i,`course:concept:${e.unitId}`);
  state=recordAttempt(opened.state,e,opened.session,held['06'][i],20+i).state;
 }
 expect(conceptEvidence(state,'conditioning',1)).toMatchObject({passed:true,independentCases:2});
 const roundtrip=parseWorkbook(exportWorkbook(state,100));expect(roundtrip).toEqual(state);
 const imported=previewWorkbook(emptyAcademy(),roundtrip,200).state;
 expect(conceptEvidence(parseAcademy(JSON.stringify(imported)),'conditioning',1)).toMatchObject({passed:false,independentCases:0,suppliedAttempts:2});
 const changed=parseAcademy(JSON.stringify(state));changed.attempts=changed.attempts.map(a=>({...a,version:2}));
 expect(conceptEvidence(changed,'conditioning',1).passed).toBe(false);
 expect(learningExercises).toHaveLength(392);
});
it('uses observed check likelihoods and zero-likelihood exclusion in the retained conditioning concept',()=>{
 const family=mathematicsRecoveryFamilies.find(f=>f.unitId==='mathematics-06')!;
 expect(family?.conceptId).toBe('conditioning');
 for(const [i,item] of family.cases.entries())expect(gradeExercise(item.exercise,held['06'][i]).correct,item.semanticId).toBe(true);
});

import { expect, it } from 'vitest';
import { gradeExercise } from '../src/tutorial/exercises';
import { solverRecoveryFamilies } from '../src/tutorial/solver-recovery';
import type { Response } from '../src/tutorial/exercises';
import { recoveryCasesFor } from '../src/tutorial/case-families';
import { exerciseById, exercisesForUnit, learningExercises, selectCase } from '../src/tutorial/pilot-exercises';
import { coverageManifest } from '../src/tutorial/coverage-manifest';
import { assistExercise, beginExercise, conceptEvidence, emptyLearning, recordAttempt } from '../src/tutorial/learning-records';
import { emptyAcademy, parseAcademy, readAcademy, saveAcademy } from '../src/tutorial/academy-progress';
import { exportWorkbook, parseWorkbook, previewWorkbook } from '../src/tutorial/workbook';
import { validateExercise } from '../src/tutorial/exercises';
const n=(value:string,unit:'BB'|'count'|'probability'|'ratio'='BB')=>({value,unit});
// Literal worked answers fixed independently of the authored bank and its answer keys.
const held:Record<string,Response[]>={
 '01':['redefine','incomplete'],'02':['share','separate'],'03':['missing','different'],
 '04':[{ev:n('.5'),g1:n('.5'),g2:n('0')},{ev:n('1'),g1:n('0'),g2:n('1.5')}],
 '05':[{check:n('.4','probability'),bet:n('0','probability'),raise:n('.6','probability')},{check:n('0','probability'),bet:n('1','probability'),raise:n('0','probability')}],
 '06':[{weighted:n('.65','probability'),mean:n('.5','probability')},{weighted:n('.375','probability'),mean:n('.5','probability')}],
 '07':['assumptions','average'],'08':['unverified','restricted'],
 '09':[{sum:n('.12'),half:n('.06')},{sum:n('.5'),half:n('.25')}],
 '10':[{lo:n('-.142'),hi:n('.642'),se:n('.2')},{lo:n('.302'),hi:n('.498'),se:n('.05')}],
 '11':[{tv:n('.25','ratio'),coverage:n('.75','ratio')},{tv:n('.5','ratio'),coverage:n('.2','ratio')}],
 '12':[{gap:n('.6'),lo:n('.4'),hi:n('.8')},{gap:n('-.1'),lo:n('-.4'),hi:n('.2')}],
 '13':['unavailable','trained'],'14':['supplied','checkpoint'],'15':['paired','plan'],
 '16':[{ev:n('-1'),half:n('2'),tv:n('.5','ratio')},{ev:n('-.24'),half:n('.8'),tv:n('.3','ratio')}],
};

it('grades two materially different reproducibility contracts without claiming measured strategy quality',()=>{
 const first=solverRecoveryFamilies.find(f=>f.unitId==='solver-study-01')!;
 expect(first.cases).toHaveLength(2);
 expect(gradeExercise(first.cases[0].exercise,'redefine').correct).toBe(true);
 expect(gradeExercise(first.cases[1].exercise,'incomplete').correct).toBe(true);
});
it('makes all finite solver-study recovery cases available through the existing registry and coverage manifest',()=>{
 const modules=coverageManifest.filter(m=>m.unitId.startsWith('solver-study-'));expect(modules).toHaveLength(16);
 for(const module of modules){
  expect(module.reassessmentFamilies,module.unitId).toHaveLength(1);expect(module.reassessmentFamilies[0].cases).toHaveLength(2);
  expect(exercisesForUnit(module.unitId).filter(e=>e.role==='assessment')).toHaveLength(4);
 }
 for(const family of solverRecoveryFamilies)for(const item of family.cases)expect(exerciseById(item.exercise.id)).toBe(item.exercise);
});
it('audits every finite case, held answer, distractor, numeric unit and bilingual explanation',()=>{
 const identities=new Set<string>(),meanings=new Set<string>();
 for(const [week,answers] of Object.entries(held)){
  const family=solverRecoveryFamilies.find(f=>f.unitId===`solver-study-${week}`)!;
  expect(family).toMatchObject({availability:'finite',version:1,conceptId:`solver-study-${week}-concept`});
  expect(family.cases).toHaveLength(2);
  for(const [i,item] of family.cases.entries()){
   const e=item.exercise;validateExercise(e);expect(gradeExercise(e,answers[i]).correct,e.id).toBe(true);
   expect(identities.has(e.id)).toBe(false);identities.add(e.id);
   const semantic=JSON.stringify(item.inputs);expect(meanings.has(semantic),item.semanticId).toBe(false);meanings.add(semantic);
   for(const text of [e.prompt,e.explanation,...e.hints]){expect(text.en.length).toBeGreaterThan(20);expect(text['zh-CN']).toMatch(/[\u3400-\u9fff]/);}
   expect(e.prompt.en).toContain('Authored finite teaching case');
   if(e.kind==='choice')for(const option of e.options){expect(gradeExercise(e,option.id).correct).toBe(option.id===answers[i]);expect(option.label['zh-CN']).toMatch(/[\u3400-\u9fff]/);}
   else if(e.kind==='table')for(const field of e.fields){
    const wrong=structuredClone(answers[i]) as Record<string,{value:string;unit:string}>;wrong[field.id].value='9999';expect(gradeExercise(e,wrong).correct).toBe(false);
    const wrongUnit=structuredClone(answers[i]) as Record<string,{value:string;unit:string}>;wrongUnit[field.id].unit='USD';expect(gradeExercise(e,wrongUnit).correct).toBe(false);
   }
  }
 }
 expect(identities.size).toBe(32);
});
it('round trips recovery records through storage and workbook import without manufacturing fresh evidence',()=>{
 let progress=emptyAcademy();progress.notes['foundations-01']='preserve earlier writing';
 for(const [i,item] of solverRecoveryFamilies.find(f=>f.unitId==='solver-study-14')!.cases.entries()){
  const opened=beginExercise(progress,item.exercise,`portable-${i}`,10+i,i,`course:${item.exercise.unitId}`);
  progress=recordAttempt(opened.state,item.exercise,opened.session,held['14'][i],20+i).state;
 }
 const bytes=new Map<string,string>(),store={getItem:(key:string)=>bytes.get(key)??null,setItem:(key:string,value:string)=>{bytes.set(key,value);},removeItem:(key:string)=>{bytes.delete(key);}};
 expect(saveAcademy(store,progress)).toBe(true);expect(readAcademy(store).progress).toEqual(progress);
 const copy=parseWorkbook(exportWorkbook(progress,100));expect(copy).toEqual(progress);
 const imported=previewWorkbook(emptyAcademy(),copy,200).state;
 expect(conceptEvidence(parseAcademy(JSON.stringify(imported)),'solver-study-14-concept',1)).toMatchObject({passed:false,suppliedAttempts:2,independentCases:0});
 expect(copy.notes['foundations-01']).toBe('preserve earlier writing');
 const nextVersion={...copy,attempts:copy.attempts.map(a=>({...a,version:2}))};
 expect(conceptEvidence(nextVersion,'solver-study-14-concept',1).passed).toBe(false);
});
it('recovers every solver-study concept after failed and assisted checks with unchanged prior evidence',()=>{
 expect(solverRecoveryFamilies).toHaveLength(16);expect(learningExercises).toHaveLength(392);
 for(const [week,answers] of Object.entries(held)){
  const unit=`solver-study-${week}`,core=learningExercises.filter(e=>e.unitId===unit),bank=[...core,...recoveryCasesFor(core,solverRecoveryFamilies)];
  const assessments=core.filter(e=>e.role==='assessment');expect(assessments).toHaveLength(2);
  let state=emptyLearning();
  const unrelated=learningExercises.find(e=>e.unitId==='foundations-01')!,previous=beginExercise(state,unrelated,`${unit}-unrelated`,1,0);
  state=recordAttempt(previous.state,unrelated,previous.session,'',2).state;
  for(const [i,e] of assessments.entries()){
   const opened=beginExercise(state,e,`${unit}-failed-${i}`,10+i,i);
   state=recordAttempt(i?assistExercise(opened.state,opened.session,'hint'):opened.state,e,opened.session,'',20+i).state;
  }
  const old=structuredClone(state),concept=assessments[0].conceptId;
  const guided=core.find(e=>e.role==='guided')!;state=beginExercise(state,guided,`${unit}-remediation`,30,0).state;
  expect(conceptEvidence(state,concept,1).passed).toBe(false);
  for(let i=0;i<2;i++){
   const picked=selectCase(state,bank,'assessment',i),e=picked.exercise!;
   expect(picked.fresh,unit).toBe(true);expect(e.id).toContain('-recovery-');
   const answer=answers[Number(e.id.slice(-1))-1];expect(gradeExercise(e,answer).correct,e.id).toBe(true);
   const opened=beginExercise(state,e,`${unit}-fresh-${i}`,40+i,i);state=recordAttempt(opened.state,e,opened.session,answer,50+i).state;
  }
  expect(conceptEvidence(state,concept,1)).toMatchObject({passed:true,independentCases:2});
  expect(state.attempts.slice(0,3)).toEqual(old.attempts);
  for(const [key,exposure] of Object.entries(old.exposures))expect(state.exposures[key]).toEqual(exposure);
  const exhausted=selectCase(state,bank,'assessment',99);expect(exhausted.fresh).toBe(false);
  const e=exhausted.exercise!,opened=beginExercise(state,e,`${unit}-repeat`,60,99);
  const answer=e.id.includes('-recovery-')?answers[Number(e.id.slice(-1))-1]:'';
  const repeated=recordAttempt(opened.state,e,opened.session,answer,61);
  expect(repeated.attempt.exposedBefore).toBe(true);expect(conceptEvidence(repeated.state,concept,1).independentCases).toBe(2);
 }
});

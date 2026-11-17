import { expect, it } from 'vitest';
import { exerciseById, exercisesForUnit, learningExercises, recoveryExercises, selectCase } from '../src/tutorial/pilot-exercises';
import { gradeExercise, validateExercise, type Response } from '../src/tutorial/exercises';
import { assistExercise, beginExercise, conceptEvidence, emptyLearning, recordAttempt } from '../src/tutorial/learning-records';
import { defineCaseFamily } from '../src/tutorial/case-families';
import { foundationRecoveryFamilies } from '../src/tutorial/foundation-recovery';

const n=(value:string,unit:'BB'|'count'|'probability'='BB')=>({value,unit});
// Worked examples fixed before authoring the recovery bank, rather than reading its keys.
const held:Record<string,Response[]>={
 '01':['left','right'],
 '02':[['8s','8d','8h','8c','As'],['Qs','Js','Ts','9s','8s']],
 '03':['f','c'],
 '04':[{increment:n('8'),to:n('19')},{increment:n('6.5'),to:n('15.5')}],
 '05':[{chips:n('750','count'),bb:n('2.5')},{chips:n('175','count'),bb:n('.875')}],
 '06':[{main:n('18'),side:n('10'),return:n('4')},{a:n('0'),b:n('26'),c:n('8')}],
 '07':[{win:n('2.4'),lose:n('-2.8'),ev:n('-.4')},{win:n('2.1'),lose:n('-1.8'),ev:n('.3')}],
 '08':[{call:n('650','count'),pot:n('9.75')},{call:n('50','count'),pot:n('4.7')}],
 '09':[n('7','count'),n('1','count')],
 '10':[{unseen:n('45','count'),outs:n('8','count'),probability:n('8/45','probability')},{unseen:n('44','count'),outs:n('7','count'),probability:n('7/44','probability')}],
 '11':[n('2/7','probability'),n('5/14','probability')],
 '12':[{ev:n('1.5'),fold:n('1/3','probability')},{ev:n('3'),fold:n('3/11','probability')}],
 '13':['independent','dependent'],
 '14':['observed','not-observed'],
 '15':[{chips:n('800','count'),bb:n('3.2')},{chips:n('550','count'),bb:n('2.75')}],
 '16':[{a:n('24'),b:n('0'),c:n('14'),total:n('38')},{a:n('10.5'),b:n('10.5'),return:n('3'),total:n('24')}],
};

it('can recover a foundation comparison check after two incorrect cases without resetting exposure',()=>{
 let state=emptyLearning();
 const base=exercisesForUnit('foundations-01').filter(e=>e.role==='assessment');
 for(const [i,e] of base.slice(0,2).entries()){
  const opened=beginExercise(state,e,`failed-${i}`,10+i,i);
  state=recordAttempt(opened.state,e,opened.session,'overreach',20+i).state;
 }
 expect(conceptEvidence(state,'foundation-1',1).passed).toBe(false);
 // Remediation is the existing guided activity; it creates no independent credit.
 const guided=exercisesForUnit('foundations-01').find(e=>e.role==='guided')!;
 const reviewed=beginExercise(state,guided,'review',30,0);
 state=recordAttempt(reviewed.state,guided,reviewed.session,'supported',31).state;
 const answers:Record<string,string>={
  'foundations-01-recovery-1':'left',
  'foundations-01-recovery-2':'right',
 };
 for(let i=0;i<2;i++){
  const picked=selectCase(state,exercisesForUnit('foundations-01'),'assessment',i);
  expect(picked.fresh).toBe(true);
  expect(answers[picked.exercise!.id]).toBeDefined();
  expect(exerciseById(picked.exercise!.id)).toEqual(picked.exercise);
  expect(gradeExercise(picked.exercise!,answers[picked.exercise!.id]).correct).toBe(true);
  const opened=beginExercise(state,picked.exercise!,`recovered-${i}`,40+i,i);
  state=recordAttempt(opened.state,picked.exercise!,opened.session,answers[picked.exercise!.id],50+i).state;
 }
 expect(conceptEvidence(state,'foundation-1',1)).toMatchObject({passed:true,independentCases:2});
 expect(state.attempts).toHaveLength(5);
 const repeated=selectCase(state,exercisesForUnit('foundations-01'),'assessment',9);
 expect(repeated.fresh).toBe(false);
});

it('rejects cosmetic reidentification of the same reasoning inputs and invalid family contracts',()=>{
 const family=foundationRecoveryFamilies[0],first=family.cases[0];
 expect(()=>defineCaseFamily({...family,cases:[first,{...first,semanticId:'renamed',exercise:{...first.exercise,id:'renamed',variantId:'renamed'}}]})).toThrow('Duplicate case meaning');
 expect(()=>defineCaseFamily({...family,cases:[first,{...family.cases[1],exercise:{...family.cases[1].exercise,conceptId:'different'}}]})).toThrow('contract mismatch');
 expect(()=>defineCaseFamily({...family,cases:[first,{...family.cases[1],inputs:{pot:Infinity}}]})).toThrow('Non-finite case input');
});

it('two correct but assisted retained pilot checks can recover while preserving unrelated history',()=>{
 let state=emptyLearning();
 const unrelated=exerciseById('foundations-01-supported-3')!;
 const old=beginExercise(state,unrelated,'unrelated',1,0);
 state=recordAttempt(old.state,unrelated,old.session,'supported',2).state;
 const unrelatedAttempt=structuredClone(state.attempts[0]);
 for(const [i,value] of ['1/5','1/4'].entries()){
  const e=exerciseById(`foundations-11-case-${i+3}`)!;
  const opened=beginExercise(state,e,`assisted-${i}`,10+i,i);
  state=recordAttempt(assistExercise(opened.state,opened.session,'hint'),e,opened.session,n(value,'probability'),20+i).state;
 }
 expect(state.attempts.slice(-2).every(a=>a.grade.correct&&a.hints===1)).toBe(true);
 expect(conceptEvidence(state,'pot-odds',1).passed).toBe(false);
 for(let i=0;i<2;i++){
  // Callers retaining an old core bank also receive the newly registered recovery pool.
  const selected=selectCase(state,learningExercises.filter(e=>e.unitId==='foundations-11'),'assessment',i);
  expect(selected.fresh).toBe(true);
  const e=selected.exercise!,answer=e.id.endsWith('-1')?'2/7':'5/14';
  const opened=beginExercise(state,e,`new-${i}`,30+i,i);
  state=recordAttempt(opened.state,e,opened.session,n(answer,'probability'),40+i).state;
 }
 expect(conceptEvidence(state,'pot-odds',1)).toMatchObject({passed:true,independentCases:2});
 expect(state.attempts[0]).toEqual(unrelatedAttempt);
 expect(state.attempts[0]).toMatchObject({exerciseId:unrelated.id,grade:{correct:true}});
 expect(state.exposures['foundations-11-case-3@1'].hints).toBe(1);
});

it('all sixteen foundation concepts recover after failed/assisted checks, preserving the 392 core identities',()=>{
 expect(learningExercises).toHaveLength(392);
 expect(recoveryExercises.filter(e=>e.unitId.startsWith('foundations-'))).toHaveLength(32);
 for(const [week,answers] of Object.entries(held)){
  const unit=`foundations-${week}`,bank=exercisesForUnit(unit),core=learningExercises.filter(e=>e.unitId===unit&&e.role==='assessment');
  expect(core).toHaveLength(2);
  let state=emptyLearning();
  for(const [i,e] of core.entries()){
   const opened=beginExercise(state,e,`${unit}-failed-${i}`,10+i,i);
   const assisted=i===1?assistExercise(opened.state,opened.session,'hint'):opened.state;
   state=recordAttempt(assisted,e,opened.session,'',20+i).state;
  }
  const concept=core[0].conceptId;
  expect(conceptEvidence(state,concept,1).passed).toBe(false);
  // Reading a guided explanation is remediation, not an eligible assessment.
  const remediation=bank.find(e=>e.role==='guided')!;
  state=beginExercise(state,remediation,`${unit}-remediation`,30,0).state;
  const recoveryIds=new Set<string>();
  for(let i=0;i<2;i++){
   const selected=selectCase(state,bank,'assessment',i);
   expect(selected.fresh,unit).toBe(true);
   const e=selected.exercise!;
   expect(e.id,unit).toMatch(/-recovery-[12]$/);
   expect(e.conceptId).toBe(concept);
   validateExercise(e);
   const answer=answers[Number(e.id.slice(-1))-1];
   expect(gradeExercise(e,answer).correct,e.id).toBe(true);
   const opened=beginExercise(state,e,`${unit}-pass-${i}`,40+i,i);
   state=recordAttempt(opened.state,e,opened.session,answer,50+i).state;
   recoveryIds.add(e.id);
  }
  expect(recoveryIds.size).toBe(2);
  expect(conceptEvidence(state,concept,1)).toMatchObject({passed:true,independentCases:2});
  expect(state.attempts.slice(0,2).every(a=>!a.grade.correct)).toBe(true);
  const exhausted=selectCase(state,bank,'assessment',9);
  expect(exhausted.fresh).toBe(false);
  const repeated=exhausted.exercise!,idx=Number(repeated.id.slice(-1))-1;
  const reopened=beginExercise(state,repeated,`${unit}-repeat`,60,1);
  const repeatedResponse=repeated.id.includes('-recovery-')?answers[idx]:'';
  const result=recordAttempt(reopened.state,repeated,reopened.session,repeatedResponse,61);
  expect(result.attempt.exposedBefore).toBe(true);
  expect(conceptEvidence(result.state,concept,1).independentCases).toBe(2);
 }
});

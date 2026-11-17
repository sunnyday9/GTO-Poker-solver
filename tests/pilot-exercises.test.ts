import { describe, expect, it } from 'vitest';
import { pilotExercises, exercisesForUnit, answerKey, icmEquity, selectCase } from '../src/tutorial/pilot-exercises';
import { gradeExercise, validateExercise } from '../src/tutorial/exercises';
import { beginExercise, recordAttempt, conceptEvidence } from '../src/tutorial/learning-records';
import { emptyAcademy } from '../src/tutorial/academy-progress';
describe('four-topic assessment pilot',()=>{
 it('provides eight versioned bilingual cases per topic with distinct supported/check/transfer/remediation roles',()=>{
  expect(pilotExercises).toHaveLength(32);expect(new Set(pilotExercises.map(e=>e.id)).size).toBe(32);
  for(const unit of ['foundations-06','foundations-11','mathematics-06','tournament-08']){
   const cases=pilotExercises.filter(e=>e.unitId===unit);expect(cases).toHaveLength(8);
   for(const role of ['guided','assessment','transfer','practice'])expect(cases.filter(e=>e.role===role)).toHaveLength(2);
   expect(new Set(cases.map(e=>e.prompt.en)).size).toBe(8);
   for(const e of cases){validateExercise(e);expect(gradeExercise(e,answerKey(e)).correct).toBe(true);}
  }
 });
 it('handles folded money, tied pots, returns and already-posted blinds in supplied ledgers',()=>{
  const cases=exercisesForUnit('foundations-06'),key=(index:number)=>answerKey(cases[index]);
  expect(key(0)).toEqual({main:{value:'15',unit:'BB'},side:{value:'14',unit:'BB'}});
  expect(key(1)).toEqual({main:{value:'20',unit:'BB'},side:{value:'9',unit:'BB'},last:{value:'8',unit:'BB'}});
  expect(key(3)).toEqual({'award-b':{value:'20',unit:'BB'},'award-c':{value:'8',unit:'BB'}});
  expect(key(4)).toEqual({main:{value:'16',unit:'BB'},side:{value:'12',unit:'BB'},'award-d':{value:'0',unit:'BB'}});
  expect(key(5)).toEqual({'award-b':{value:'22',unit:'BB'},'return-c':{value:'3',unit:'BB'}});
  expect(key(6)).toEqual({'award-a':{value:'4',unit:'BB'},'award-b':{value:'8',unit:'BB'},'award-c':{value:'8',unit:'BB'}});
  expect(gradeExercise(cases[7],{total:{value:'15.5',unit:'BB'},side:{value:'8',unit:'BB'}}).code).toBe('double-counted-blind');
 });
 it('accepts equivalent numeric forms and diagnoses meaningful changed-context mistakes',()=>{
  const odds=exercisesForUnit('foundations-11');
  expect(gradeExercise(odds[3],{value:'1/4',unit:'probability'}).correct).toBe(true);
  expect(gradeExercise(odds[3],{value:'20',unit:'percent'}).code).toBe('counted-bet-twice');
  expect(gradeExercise(odds[4],{value:'1/9',unit:'probability'}).correct).toBe(true);
  expect(gradeExercise(odds[5],{value:'40%',unit:'probability'}).correct).toBe(true);
  expect(gradeExercise(odds[5],{value:'.6',unit:'probability'}).code).toBe('tie-as-full-win');
  const conditioning=exercisesForUnit('mathematics-06');
  expect(gradeExercise(conditioning[0],{value:'.4',unit:'probability'}).code).toBe('prior-instead-of-posterior');
  expect(gradeExercise(conditioning[5],{value:'3/5',unit:'probability'}).correct).toBe(true);
  expect(gradeExercise(conditioning[7],{value:'50',unit:'percent'}).correct).toBe(true);
 });
 it('derives ICM from complete small-field states and preserves its two-player/flat-payout exceptions',()=>{
  expect(icmEquity([60,40],[100,60])).toBe(84);
  expect(icmEquity([100,100,100],[50,30,20])).toBeCloseTo(100/3);
  expect(icmEquity([200,0,100],[50,30,20])).toBeCloseTo(130/3);
  expect(icmEquity([0,200,100],[50,30,20])).toBe(20);
  const cases=exercisesForUnit('tournament-08');
  expect(gradeExercise(cases[4],{value:'0',unit:'USD'}).correct).toBe(true);
  expect(gradeExercise(cases[5],{value:'100',unit:'USD'}).correct).toBe(true);
  expect(gradeExercise(cases[6],{value:'100',unit:'BB'}).code).toBe('wrong-unit');
  expect(gradeExercise(cases[6],{value:String(100/3),unit:'USD'}).code).toBe('chip-neutral-is-prize-neutral');
  expect(()=>icmEquity([0,0,100],[50,30,20])).toThrow();
 });
 it('selects reproducibly, consumes held-out exposure and never renames seen cases as unseen',()=>{
  const cases=exercisesForUnit('foundations-11');let state=emptyAcademy();
  expect(selectCase(state,cases,'transfer',99)).toEqual(selectCase(state,cases,'transfer',99));
  for(let i=0;i<2;i++){const selected=selectCase(state,cases,'transfer',i);expect(selected.fresh).toBe(true);const opened=beginExercise(state,selected.exercise!,'transfer-'+i,10+i,i);state=recordAttempt(opened.state,selected.exercise!,opened.session,answerKey(selected.exercise!),20+i).state;}
  expect(selectCase(state,cases,'transfer',88).fresh).toBe(false);
  expect(conceptEvidence(state,'pot-odds',1)).toMatchObject({passed:false,transferCases:2});
 });
});

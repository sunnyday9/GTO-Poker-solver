import { describe, expect, it } from 'vitest';
import { learningMeasures } from '../src/tutorial/learning-measures';
import { emptyAcademy, parseAcademy } from '../src/tutorial/academy-progress';
import { exerciseById, answerKey } from '../src/tutorial/pilot-exercises';
import { beginExercise, recordAttempt } from '../src/tutorial/learning-records';
describe('honest local learning denominators',()=>{
 it('reproduces known first/transfer/delayed and confidence denominators without counting imported, assisted or repeated records',()=>{
  let state=emptyAcademy();const cases=['foundations-11-case-3','foundations-11-case-4','foundations-11-case-5','foundations-11-case-6'].map(id=>exerciseById(id)!);
  const time=Date.UTC(2026,10,2,12);for(const [i,e]of cases.entries()){const start=beginExercise(state,e,'metrics-'+i,time+i*86400000,i);if(i===3)start.state.exposures[start.session.key].hints=1;state=recordAttempt(start.state,e,start.session,i===1?{value:'999',unit:'BB'}:answerKey(e),time+i*86400000+1,i===0?75:undefined,i===2?'review':undefined).state;}
  const m=learningMeasures(state);expect(m.assessment).toEqual({correct:1,total:2});expect(m.transfer).toEqual({correct:1,total:1});expect(m.delayed).toEqual({correct:1,total:1});expect(m.assistedAttempts).toBe(1);expect(m.confidence.reported).toBe(1);expect(m.confidence.missing).toBe(2);expect(m.confidence.brier).toBe(.0625);expect(m.activeDurationMs).toBeNull();
  const imported=structuredClone(state);imported.attempts=imported.attempts.map(a=>({...a,source:{kind:'imported',origin:'fixture',importedAt:time+5*86400000,originalKind:'local'}}));expect(learningMeasures(imported).assessment.total).toBe(0);expect(parseAcademy(JSON.stringify(state))).toEqual(state);
 });
 it('includes new recovery checks in the same honest local assessment denominator',()=>{
  let state=emptyAcademy();
  for(const [i,id] of ['foundations-11-recovery-1','foundations-11-recovery-2'].entries()){
   const exercise=exerciseById(id)!,opened=beginExercise(state,exercise,`recovery-metrics-${i}`,100+i*2,i);
   state=recordAttempt(opened.state,exercise,opened.session,{value:i===0?'2/7':'5/14',unit:'probability'},101+i*2).state;
  }
  expect(learningMeasures(state).assessment).toEqual({correct:2,total:2});
  expect(learningMeasures(state).confidence).toMatchObject({reported:0,missing:2});
 });
 it('keeps missing confidence/timing missing and a report-window clear leaves source records intact',()=>{
  const state=emptyAcademy(),before=JSON.stringify(state),m=learningMeasures(state,Date.now());expect(m.confidence.brier).toBeNull();expect(m.activeDurationMs).toBeNull();expect(m.assessment.total).toBe(0);expect(JSON.stringify(state)).toBe(before);
 });
});

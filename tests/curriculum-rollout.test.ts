import { describe, expect, it } from 'vitest';
import { coverageManifest } from '../src/tutorial/coverage-manifest';
import { learningExercises, allExercises, exercisesForUnit, answerKey, exerciseById } from '../src/tutorial/pilot-exercises';
import { validateExercise, gradeExercise } from '../src/tutorial/exercises';
import { icmEquity } from '../src/tutorial/small-field-icm';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt } from '../src/tutorial/learning-records';
import { exportWorkbook, parseWorkbook, previewWorkbook } from '../src/tutorial/workbook';
import { learningMeasures } from '../src/tutorial/learning-measures';
const fields=(unit:string,index:number)=>{const e=exercisesForUnit(unit)[index];if(e.kind!=='table')throw Error(e.id);return Object.fromEntries(e.fields.map(f=>[f.id,f.expected]));};
describe('64-unit rollout contract and independent arithmetic derivations',()=>{
 it('preserves64 units,392 core cases, unique registry identities and complete bilingual materials',()=>{
  expect(coverageManifest).toHaveLength(64);expect(learningExercises).toHaveLength(392);expect(new Set(allExercises.map(e=>e.id)).size).toBe(allExercises.length);
  for(const m of coverageManifest){const bank=learningExercises.filter(e=>e.unitId===m.unitId);expect(bank.filter(e=>['guided','practice'].includes(e.role)).length,m.unitId).toBeGreaterThanOrEqual(2);expect(bank.filter(e=>e.role==='assessment').length,m.unitId).toBe(2);expect(bank.filter(e=>e.role==='transfer').length,m.unitId).toBe(2);expect(m.glossary.length,m.unitId).toBeGreaterThan(0);expect(m.coreInputs.length).toBeGreaterThan(0);for(const locale of ['en','zh-CN'] as const){expect(m.rubric[locale]).toBeTruthy();expect(m.supportedExample.solution[locale]).toBeTruthy();expect(m.prerequisites[locale]).toBeTruthy();}}
  for(const e of allExercises){expect(()=>validateExercise(e),e.id).not.toThrow();expect(gradeExercise(e,answerKey(e)).correct,e.id).toBe(true);expect(exerciseById(e.id),e.id).toBe(e);if(e.kind==='table')for(const f of e.fields){const wrong=structuredClone(answerKey(e)) as Record<string,{value:string;unit:string}>;wrong[f.id].value=String(f.expected+2);expect(gradeExercise(e,wrong).correct,e.id+' '+f.id).toBe(false);}}
 });
 it('independently derives draw, sunk-cost, polarization, conditioning and geometry representatives',()=>{
  expect(fields('mathematics-04',0).hit).toBeCloseTo(1-(38*37)/(47*46),12);
  expect(fields('mathematics-02',0).call).toBeCloseTo(.2*27-3,12);
  expect(fields('mathematics-10',0)).toEqual({fraction:.25,ratio:1/3,call:2/3});
  expect(fields('mathematics-08',4).q).toBe(.5);
  expect(fields('mathematics-13',5)).toEqual({spr:3,pot:50,stack:10});
  expect(fields('mathematics-09',4).threshold).toBe(0);
 });
 it('derives ICM using finish-order probabilities and verifies conserved pot/reward quantities',()=>{
  const stacks=[5,10,15],prizes=[60,30,10],total=30;
  const p1=5/30,p2=10/30*5/20+15/30*5/15;
  expect(fields('tournament-07',1).p0).toBeCloseTo(p1*60+p2*30+(1-p1-p2)*10,12);
  for(const values of [[10,10,10],[4,8,8],[20,10,10]])expect(values.reduce((sum,_,i)=>sum+icmEquity(values,prizes,i),0)).toBeCloseTo(100,10);
  expect(fields('tournament-11',3)).toEqual({b:29,c:8,return:0,total:37});
  expect(fields('tournament-11',5)).toEqual({b:25,c:6,return:2,total:33});
  expect(fields('tournament-10',4).cash).toBe(0);expect(fields('tournament-12',4).cash).toBe(0);
 });
 it('independently derives algorithm and metric boundary cases without training',()=>{
  expect(fields('solver-study-04',0)).toEqual({ev:0,g1:0,g2:0});
  expect(fields('solver-study-05',4)).toEqual({a0:1/3,a1:1/3,a2:1/3});
  expect(fields('solver-study-06',5)).toEqual({weighted:0,mean:.5,available:0});
  expect(fields('solver-study-09',5).half).toBeCloseTo(.05,12);
  expect(fields('solver-study-10',5).se).toBe(.025);
  expect(fields('solver-study-11',5)).toEqual({tv:0,shared:0,excluded:2});
  expect(fields('solver-study-12',5).lo).toBeCloseTo(-.3,12);
 });
 it('round-trips all392 real registry responses with notes, regrading and imported-history exclusion',()=>{
  let state=emptyAcademy();for(const [i,e]of learningExercises.entries()){const opened=beginExercise(state,e,'rollout-roundtrip-'+i,1000+i*2,i);state=recordAttempt(opened.state,e,opened.session,answerKey(e),1001+i*2).state;}
  state.notes['solver-study-16']='A retained authored portfolio, not a human pilot observation.';
  const restored=previewWorkbook(emptyAcademy(),parseWorkbook(exportWorkbook(state,10000)),10001);
  expect(restored.unsupported).toBe(0);expect(restored.state.attempts).toHaveLength(392);expect(restored.state.attempts.every(a=>a.grade.correct&&a.source.kind==='imported')).toBe(true);expect(restored.state.notes).toEqual(state.notes);
  expect(learningMeasures(state).assessment).toEqual({correct:128,total:128});expect(learningMeasures(restored.state).assessment.total).toBe(0);expect(learningMeasures(restored.state).transfer.total).toBe(0);
 });
 it('checks independently hand-derived representatives in every added numerical unit family',()=>{
  const expected:Record<string,Record<string,number>>={
   'mathematics-01':{win:3.2,lose:-1.8,ev:1.4},'mathematics-02':{call:2.4,fold:0},'mathematics-03':{q:.25,lo:-1,hi:3},'mathematics-04':{hit:1-1406/2162,miss:1406/2162},'mathematics-05':{mass:.75,equity:.65},'mathematics-07':{v:5,b:3,q:.375},'mathematics-08':{q:1/3,ev:0,pot:30},'mathematics-09':{ev:1,threshold:1/3},'mathematics-10':{fraction:.25,ratio:1/3,call:2/3},'mathematics-12':{raw:8,ev:3},'mathematics-13':{spr:3,pot:20,stack:25},'mathematics-14':{expected:3,'all-check':.0282475249,next:.3},'mathematics-15':{lo:-2,hi:2.5,mid:.25},'mathematics-16':{mass:9,q:1/3,ev:0,ratio:.5},
   'tournament-02':{ab:12,ac:20},'tournament-03':{pot:2.25,remaining:29.875},'tournament-05':{fold:1.2,called:.21,ev:1.41},'tournament-06':{spr:2,pot:20,stack:15,'next-spr':.75},'tournament-07':{first:1/3,p0:100/3,p1:100/3,p2:100/3},'tournament-09':{threshold:.5,gain:0},'tournament-10':{cash:8,carry:8,spend:8},'tournament-11':{b:18,c:6,return:0,total:24},'tournament-12':{mean:10,cash:3},'tournament-13':{base:100,delta:0},'tournament-14':{ff:.36,cc:.16},'tournament-16':{b:29,c:8,cash:20,carry:20},
   'solver-study-04':{ev:0,g1:0,g2:0},'solver-study-05':{a0:.75,a1:.25,a2:0},'solver-study-06':{weighted:.25,mean:.5,available:1},'solver-study-09':{sum:.6,half:.3},'solver-study-10':{lo:.004,hi:.396,se:.1},'solver-study-11':{tv:.3,shared:2,excluded:0},'solver-study-12':{gap:.3,lo:.1,hi:.5},'solver-study-16':{ev:.16,half:.4,tv:.3}
  };
  for(const [unit,key]of Object.entries(expected)){const actual=fields(unit,0);expect(Object.keys(actual),unit).toEqual(Object.keys(key));for(const [id,value]of Object.entries(key))expect(actual[id],unit+' '+id).toBeCloseTo(value,10);}
 });
});

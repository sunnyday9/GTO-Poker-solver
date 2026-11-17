import { describe, expect, it } from 'vitest';
import { ACADEMY_KEY, emptyAcademy, parseAcademy, readAcademy, saveAcademy } from '../src/tutorial/academy-progress';
import { assistExercise, beginExercise, conceptEvidence, recordAttempt, resumeExercise, updateExerciseDraft } from '../src/tutorial/learning-records';
import { answerKey, exercisesForUnit } from '../src/tutorial/pilot-exercises';
import type { Exercise, Response } from '../src/tutorial/exercises';

describe('durable exercise sessions at the learning-record boundary', () => {
 it('resumes the first opening with its partial numeric answer, selected unit and confidence', () => {
  const cases=exercisesForUnit('foundations-11'),exercise=cases.find(e=>e.kind==='numeric'&&e.role==='assessment')!;
  const opened=beginExercise(emptyAcademy(),exercise,'original-session',100,42,'concept:foundations-11');
  const drafted=updateExerciseDraft(opened.state,opened.session,{value:'25',unit:'percent'},75);
  const restored=parseAcademy(JSON.stringify(drafted));
  const resumed=resumeExercise(restored,cases,'concept:foundations-11');
  expect(resumed).toMatchObject({exercise:{id:exercise.id},session:{id:'original-session',startedAt:100,seed:42,exposedBefore:false},draft:{response:{value:'25',unit:'percent'},confidence:75}});
  expect(restored.exposures[opened.session.key].seen).toBe(1);
 });
 it('retains assistance on the same resumed session and completes exactly once after reload', () => {
  const cases=exercisesForUnit('foundations-01'),exercise=cases.find(e=>e.role==='assessment')!;
  const opened=beginExercise(emptyAcademy(),exercise,'assisted-session',100,7,'concept:foundations-01');
  const helped=assistExercise(opened.state,opened.session,'hint');
  const restored=parseAcademy(JSON.stringify(helped)),resumed=resumeExercise(restored,cases,'concept:foundations-01')!;
  expect(restored.sessions?.[opened.session.id].hints).toBe(1);
  const submitted=recordAttempt(restored,exercise,resumed.session,answerKey(exercise),200);
  const reloaded=parseAcademy(JSON.stringify(submitted.state));
  const retry=recordAttempt(reloaded,exercise,resumed.session,answerKey(exercise),300);
  expect(retry.attempt.id).toBe(submitted.attempt.id);
  expect(retry.state.attempts).toHaveLength(1);
  expect(retry.state.sessions?.[opened.session.id]).toMatchObject({submittedAt:200,attemptId:submitted.attempt.id,hints:1});
  expect(resumeExercise(retry.state,cases,'concept:foundations-01')).toBeUndefined();
  expect(conceptEvidence(retry.state,exercise.conceptId,exercise.version).independentCases).toBe(0);
 });
 it('refuses a stale tab save and retains durable drafts without acknowledging the stale write', () => {
  const values=new Map<string,string>(),store={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};
  const first=emptyAcademy();expect(saveAcademy(store,first)).toBe(true);
  const stale=readAcademy(store).progress,current=readAcademy(store).progress;
  const exercise=exercisesForUnit('foundations-01').find(e=>e.role==='assessment')!;
  const opened=beginExercise(current,exercise,'newer-session',100,42,'concept:foundations-01');
  expect(saveAcademy(store,opened.state)).toBe(true);const committed=store.getItem(ACADEMY_KEY);
  expect(saveAcademy(store,{...stale,notes:{'foundations-01':'stale tab'}})).toBe(false);
  expect(store.getItem(ACADEMY_KEY)).toBe(committed);
  expect(readAcademy(store).progress.sessions?.['newer-session'].id).toBe('newer-session');
 });
 it('retains separate card, choice, numeric and table drafts across activity changes', () => {
  const base=exercisesForUnit('foundations-11').find(e=>e.kind==='numeric')!;
  if(base.kind!=='numeric')throw Error('Numeric fixture required');
  const cases:Exercise[]=[{...base,id:'draft-cards',kind:'cards',cards:['As','Kd','Qc'],expected:['As','Kd']},{...base,id:'draft-choice',kind:'choice',options:[{id:'yes',label:base.prompt,feedback:base.prompt},{id:'no',label:base.prompt,feedback:base.prompt}],correct:'yes'},{...base,id:'draft-numeric'},{...base,id:'draft-table',kind:'table',fields:[{...base.field,id:'first'},{...base.field,id:'second'}]}];
  const drafts:Response[]=[['As'],'yes',{value:'1/',unit:'percent'},{first:{value:'25',unit:'percent'},second:{value:'',unit:'probability'}}];
  let state=emptyAcademy();
  for(let i=0;i<cases.length;i++){const opened=beginExercise(state,cases[i],`draft-${i}`,100+i,42,`activity:${i}`);state=updateExerciseDraft(opened.state,opened.session,drafts[i],50);}
  const restored=parseAcademy(JSON.stringify(state));
  for(let i=0;i<cases.length;i++)expect(resumeExercise(restored,cases,`activity:${i}`)?.draft).toEqual({response:drafts[i],confidence:50});
  const incompatible=cases.map(e=>({...e,version:2}));
  expect(resumeExercise(restored,incompatible,'activity:0')).toBeUndefined();
  expect(restored.sessions?.['draft-0'].version).toBe(1);
 });
 it('blocks stale ownership and treats imported unfinished work as supplied practice', () => {
  const cases=exercisesForUnit('foundations-01'),e=cases.find(e=>e.role==='assessment')!;
  const first=beginExercise(emptyAcademy(),e,'older',100,1,'activity:first'),newer=beginExercise(first.state,e,'newer',101,2,'activity:other');
  const wrongOwner={...first.session,id:newer.session.id};
  expect(()=>updateExerciseDraft(newer.state,wrongOwner,answerKey(e))).toThrow('expired');
  expect(()=>recordAttempt(newer.state,e,wrongOwner,answerKey(e),200)).toThrow('expired');
  const imported=structuredClone(first.state);imported.sessions!.older.source={kind:'imported',origin:'old-workbook',importedAt:150,originalKind:'local'};
  const result=recordAttempt(imported,e,first.session,answerKey(e),200);
  expect(result.attempt.source.kind).toBe('imported');
  expect(conceptEvidence(result.state,e.conceptId,e.version).independentCases).toBe(0);
 });
 it('keeps the same exercise independently resumable in two activities and awards at most one first response', () => {
  const cases=exercisesForUnit('foundations-11'),e=cases.find(e=>e.role==='assessment')!;
  const concept=beginExercise(emptyAcademy(),e,'concept-opening',100,1,'course:concept:foundations-11');
  const drafted=updateExerciseDraft(concept.state,concept.session,{value:'12.',unit:'percent'},75);
  const visual=beginExercise(drafted,e,'visual-opening',101,2,'course:visual:foundations-11');
  const both=updateExerciseDraft(visual.state,visual.session,{value:'1/',unit:'probability'},50);
  const restored=parseAcademy(JSON.stringify(both));
  const resumedConcept=resumeExercise(restored,cases,'course:concept:foundations-11')!;
  expect(resumedConcept).toMatchObject({session:{id:'concept-opening',exposedBefore:false},draft:{response:{value:'12.',unit:'percent'},confidence:75}});
  expect(resumeExercise(restored,cases,'course:visual:foundations-11')).toMatchObject({session:{id:'visual-opening'},draft:{response:{value:'1/',unit:'probability'},confidence:50}});
  const updated=updateExerciseDraft(restored,resumedConcept.session,answerKey(e));
  const first=recordAttempt(updated,e,resumedConcept.session,answerKey(e),200);
  const second=recordAttempt(first.state,e,visual.session,answerKey(e),201);
  expect(first.attempt.exposedBefore).toBe(false);expect(second.attempt.exposedBefore).toBe(true);
  expect(conceptEvidence(second.state,e.conceptId,e.version).independentCases).toBe(1);
  expect(recordAttempt(second.state,e,concept.session,answerKey(e),202).state.attempts).toHaveLength(2);
 });
 it('shares assistance and submission exposure without invalidating either activity draft', () => {
  const cases=exercisesForUnit('foundations-11'),e=cases.find(e=>e.role==='assessment')!;
  const concept=beginExercise(emptyAcademy(),e,'concept-help',100,1,'course:concept:foundations-11');
  const visual=beginExercise(concept.state,e,'visual-help',101,2,'course:visual:foundations-11');
  const helped=assistExercise(visual.state,concept.session,'hint');
  const revealed=assistExercise(helped,visual.session,'reveal');
  const restored=parseAcademy(JSON.stringify(revealed));
  expect(resumeExercise(restored,cases,'course:concept:foundations-11')?.session.id).toBe('concept-help');
  expect(resumeExercise(restored,cases,'course:visual:foundations-11')?.session.id).toBe('visual-help');
  const first=recordAttempt(restored,e,visual.session,answerKey(e),200);
  const second=recordAttempt(first.state,e,concept.session,answerKey(e),201);
  expect(first.attempt).toMatchObject({hints:1,revealed:true,exposedBefore:true});
  expect(second.attempt).toMatchObject({hints:1,revealed:true,exposedBefore:true});
  expect(conceptEvidence(second.state,e.conceptId,e.version).independentCases).toBe(0);
 });
 it('preserves old records without drafts and rejects unreadable/future draft bytes without replacing them', () => {
  const legacy=emptyAcademy();delete legacy.sessions;
  expect(parseAcademy(JSON.stringify(legacy)).sessions).toEqual({});
  const opened=beginExercise(emptyAcademy(),exercisesForUnit('foundations-01')[0],'future-draft',100,1,'activity:first');
  const values=new Map<string,string>(),store={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};
  const future={...opened.state,sessions:{...opened.state.sessions,'future-draft':{...opened.state.sessions!['future-draft'],schema:9}}},raw=JSON.stringify(future);store.setItem(ACADEMY_KEY,raw);
  expect(readAcademy(store)).toMatchObject({available:false,recovery:{raw}});
  expect(saveAcademy(store,emptyAcademy())).toBe(false);expect(store.getItem(ACADEMY_KEY)).toBe(raw);
  const state=emptyAcademy(),failing={...store,getItem:()=>null,setItem:()=>{throw Error('quota');}};
  expect(saveAcademy(failing,state)).toBe(false);expect(state.storageRevision).toBeUndefined();
 });
});

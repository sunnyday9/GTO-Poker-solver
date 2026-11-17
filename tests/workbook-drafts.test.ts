import { describe, expect, it } from 'vitest';
import { ACADEMY_KEY, emptyAcademy, readAcademy, saveAcademy } from '../src/tutorial/academy-progress';
import { commitWorkbook, exportWorkbook, parseWorkbook, previewWorkbook, readableWorkbook } from '../src/tutorial/workbook';
import { beginExercise, conceptEvidence, recordAttempt, resumeExercise, updateExerciseDraft } from '../src/tutorial/learning-records';
import { answerKey, learningExercises } from '../src/tutorial/pilot-exercises';

const cases=learningExercises.filter(e=>e.unitId==='foundations-01'&&e.role==='assessment');
function draft(id:string,activityId='course-foundations-01',exercise=cases[0],response=answerKey(exercise)){
 const opened=beginExercise(emptyAcademy(),exercise,id,10,7,activityId);
 return updateExerciseDraft(opened.state,opened.session,response,63);
}

const storage=()=>{const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};};

describe('portable exercise drafts',()=>{
 it('acknowledges restore ownership and rejects the previously open tab without losing imported work',()=>{
  const store=storage(),original=emptyAcademy();expect(saveAcademy(store,original)).toBe(true);
  const stale=readAcademy(store).progress,incoming=emptyAcademy();incoming.notes['foundations-01']='Restored reasoning';
  const preview=previewWorkbook(original,incoming,100);
  expect(commitWorkbook(store,preview,store.getItem(ACADEMY_KEY))).toBe(true);
  expect(saveAcademy(store,{...stale,notes:{'foundations-01':'Stale typing'}})).toBe(false);
  expect(readAcademy(store).progress.notes['foundations-01']).toBe('Restored reasoning');
  expect(saveAcademy(store,{...preview.state,notes:{...preview.state.notes,'foundations-02':'New acknowledged work'}})).toBe(true);
 });
 it('restores an older draft again after its previous imported copy was edited and submitted',()=>{
  const incoming=draft('remote-opening','course-foundations-01',cases[0],'');
  const first=previewWorkbook(emptyAcademy(),incoming,100).state,resumed=resumeExercise(first,cases,'course-foundations-01')!;
  const completed=recordAttempt(first,cases[0],resumed.session,answerKey(cases[0]),200).state;
  const again=previewWorkbook(completed,incoming,300,false,true).state;
  expect(Object.keys(again.sessions!)).toHaveLength(2);
  expect(again.attempts).toHaveLength(1);
  expect(resumeExercise(again,cases,'course-foundations-01')!.draft.response).toBe('');
 });
 it('does not let restored completed history supersede a different unfinished local response',()=>{
  const current=draft('local-opening'),remote=draft('remote-completed');
  const completed=recordAttempt(remote,cases[0],remote.sessions!['remote-completed'],answerKey(cases[0]),20).state;
  const incoming=beginExercise(completed,cases[1],'remote-unfinished',30,8,'course-foundations-01').state;
  const merged=previewWorkbook(current,incoming,100,false,true).state;
  expect(resumeExercise(merged,cases,'course-foundations-01','local-opening')).toBeDefined();
  expect(resumeExercise(merged,cases,'course-foundations-01')!.exercise.id).toBe(cases[1].id);
 });
 it('retains corrupt and future session bytes through explicit recovery and does not acknowledge unavailable or full storage',()=>{
  const future=draft('future-opening'),futureRaw=JSON.stringify({...future,sessions:{'future-opening':{...future.sessions!['future-opening'],schema:9}}});
  for(const raw of ['{unreadable',futureRaw]){
   const store=storage();store.setItem(ACADEMY_KEY,raw);
   expect(readAcademy(store)).toMatchObject({available:false,recovery:{raw}});
   expect(saveAcademy(store,emptyAcademy())).toBe(false);expect(store.getItem(ACADEMY_KEY)).toBe(raw);
   const preview=previewWorkbook(emptyAcademy(),draft('recovered-opening'),100);
   expect(commitWorkbook(store,preview,raw)).toBe(true);
   expect(store.getItem(`${ACADEMY_KEY}-unreadable`)).toBe(raw);
   expect(resumeExercise(readAcademy(store).progress,cases,'course-foundations-01')).toBeDefined();
  }
  const store=storage(),preview=previewWorkbook(emptyAcademy(),draft('remote-opening'),100),full={...store,setItem:()=>{throw Error('quota');}};
  expect(commitWorkbook(full,preview,null)).toBe(false);expect(preview.state.storageRevision).toBeUndefined();expect(store.getItem(ACADEMY_KEY)).toBeNull();
  const unavailable={...store,getItem:()=>{throw Error('unavailable');}};
  expect(commitWorkbook(unavailable,preview,null)).toBe(false);expect(preview.state.storageRevision).toBeUndefined();
 });
 it('retains incompatible drafts in JSON and readable exports while leaving a route to a current case',()=>{
  const incoming=draft('obsolete-opening');incoming.sessions!['obsolete-opening'].version=77;incoming.sessions!['obsolete-opening'].key=`${cases[0].id}@77`;
  const merged=previewWorkbook(emptyAcademy(),incoming,100).state;
  expect(resumeExercise(merged,cases,'course-foundations-01')).toBeUndefined();
  expect(Object.values(parseWorkbook(exportWorkbook(merged,200)).sessions!)[0]).toMatchObject({version:77,response:answerKey(cases[0]),source:{kind:'imported'}});
  expect(readableWorkbook(merged,'en')).toContain('Unavailable content version');
  expect(readableWorkbook(merged,'en')).toContain(JSON.stringify(answerKey(cases[0])));
  expect(beginExercise(merged,cases[1],'current-opening',300,4,'course-foundations-01').session.id).toBe('current-opening');
 });
 it('rejects a preview built from a stale local snapshot even when it captured the newest durable bytes',()=>{
  const store=storage(),first=emptyAcademy();saveAcademy(store,first);
  const stale=readAcademy(store).progress,current=readAcademy(store).progress;
  current.notes['foundations-01']='Other tab acknowledged';saveAcademy(store,current);
  const preview=previewWorkbook(stale,draft('remote-opening'),100);
  const latestBytes=store.getItem(ACADEMY_KEY);
  expect(commitWorkbook(store,preview,latestBytes)).toBe(false);
  expect(store.getItem(ACADEMY_KEY)).toBe(latestBytes);
 });
 it('honors the chosen activity draft across different cases and remote clocks',()=>{
  const current=draft('local-opening'),opened=beginExercise(emptyAcademy(),cases[1],'remote-opening',9000,8,'course-foundations-01');
  const incoming=updateExerciseDraft(opened.state,opened.session,answerKey(cases[1]));
  expect(resumeExercise(previewWorkbook(current,incoming,10000).state,cases,'course-foundations-01')!.exercise.id).toBe(cases[0].id);
  expect(resumeExercise(previewWorkbook(current,incoming,10000,false,true).state,cases,'course-foundations-01')!.exercise.id).toBe(cases[1].id);
 });
 it('remaps completed session and exposure identities to the preserved imported attempt on collision',()=>{
  const local=draft('same-opening'),remote=draft('same-opening','course-foundations-01',cases[0],'');
  const current=recordAttempt(local,cases[0],local.sessions!['same-opening'],answerKey(cases[0]),20).state;
  const incoming=recordAttempt(remote,cases[0],remote.sessions!['same-opening'],'',20).state;
  const merged=previewWorkbook(current,incoming,100).state;
  const supplied=Object.values(merged.sessions!).find(s=>s.source.kind==='imported')!;
  expect(supplied.id).not.toBe('same-opening');
  expect(supplied.attemptId).not.toBe(current.attempts[0].id);
  expect(recordAttempt(merged,cases[0],supplied,'',200).attempt).toMatchObject({id:supplied.attemptId,source:{kind:'imported'},grade:{correct:false}});
  expect(parseWorkbook(exportWorkbook(merged,300))).toEqual(merged);
 });
 it('preserves both conflicting responses and disjoint drafts while requiring the explicit active-draft choice',()=>{
  const current=draft('local-opening'),incoming=draft('remote-opening','course-foundations-01',cases[0],'');
  const other=beginExercise(incoming,cases[1],'other-opening',11,8,'review-foundations-01');
  const supplied=updateExerciseDraft(other.state,other.session,answerKey(cases[1]));
  const keep=previewWorkbook(current,supplied,100);
  expect(keep.draftCollisions).toEqual(['course-foundations-01']);
  expect(Object.values(keep.state.sessions!).map(s=>s.response)).toEqual(expect.arrayContaining([answerKey(cases[0]),'',answerKey(cases[1])]));
  expect(resumeExercise(keep.state,cases,'course-foundations-01')!.session.id).toBe('local-opening');
  expect(resumeExercise(keep.state,cases,'review-foundations-01')).toBeDefined();
  const useIncoming=previewWorkbook(current,supplied,100,false,true);
  expect(resumeExercise(useIncoming.state,cases,'course-foundations-01')!.draft.response).toBe('');
  expect(useIncoming.state.sessions!['local-opening'].response).toEqual(answerKey(cases[0]));
  expect(()=>updateExerciseDraft(useIncoming.state,current.sessions!['local-opening'],answerKey(cases[0]))).toThrow(/expired/);
  expect(current.sessions!['local-opening'].response).toEqual(answerKey(cases[0]));
  const repeated=previewWorkbook(keep.state,supplied,200,false,true);
  expect(repeated.draftCollisions).toEqual(['course-foundations-01']);
  expect(resumeExercise(repeated.state,cases,'course-foundations-01')!.draft.response).toBe('');
  expect(Object.keys(repeated.state.sessions!)).toHaveLength(3);
 });
 it('round trips an unfinished imported response as supplied practice with its original session metadata',()=>{
  const original=draft('remote-opening'),roundtrip=parseWorkbook(exportWorkbook(original,100));
  expect(roundtrip.sessions).toEqual(original.sessions);
  const imported=previewWorkbook(emptyAcademy(),roundtrip,200).state;
  const resumed=resumeExercise(imported,cases,'course-foundations-01');expect(resumed).toBeDefined();
  expect(resumed!.draft).toEqual({response:answerKey(cases[0]),confidence:63});
  expect(imported.sessions![resumed!.session.id]).toMatchObject({version:1,seed:7,startedAt:10,source:{kind:'imported',origin:'remote-opening',importedAt:200}});
  expect(imported.exposures[resumed!.session.key].sessionId).toBe(resumed!.session.id);
  const submitted=recordAttempt(imported,resumed!.exercise,resumed!.session,resumed!.draft.response,300).state;
  expect(submitted.attempts[0]).toMatchObject({source:{kind:'imported'},exposedBefore:true});
  expect(conceptEvidence(submitted,cases[0].conceptId,1).independentCases).toBe(0);
  expect(Object.keys(previewWorkbook(imported,roundtrip,400).state.sessions!)).toHaveLength(1);
 });
});

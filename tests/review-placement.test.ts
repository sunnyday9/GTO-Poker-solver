import { describe, expect, it } from 'vitest';
import { allExercises, answerKey } from '../src/tutorial/pilot-exercises';
import { emptyAcademy, parseAcademy } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt, conceptEvidence } from '../src/tutorial/learning-records';
import { defaultReview, localDay, readReview, reviewQueue, saveReview, REVIEW_KEY } from '../src/tutorial/review';
import { diagnosticItems, placementSummary } from '../src/tutorial/placement';
const day=86400000,time=Date.UTC(2026,2,7,17);
function attempt(context?:'diagnostic'|'review',correct=true,hints:0|1=0){const e=allExercises.find(e=>e.unitId==='foundations-11'&&e.role==='assessment')!,start=beginExercise(emptyAcademy(),e,'fake-clock',time,0);start.state.exposures[start.session.key].hints=hints;return {e,state:recordAttempt(start.state,e,start.session,correct?answerKey(e):{value:'999',unit:'BB'},time+1,75,context).state};}
describe('local review scheduling and optional prerequisite placement',()=>{
 it('uses saved-zone calendar dates across DST and host timezone changes',()=>{
  expect(localDay(Date.UTC(2026,2,8,5),'America/New_York')).toBe(localDay(Date.UTC(2026,2,9,4),'America/New_York')-1);
  const {state}=attempt(),s=defaultReview('America/New_York');expect(reviewQueue(state,allExercises,s,time+day-1).items[0].due).toBe(true);expect(s.zone).toBe('America/New_York');
 });
 it('recommends incorrect/assisted material sooner and never forces a waiting period',()=>{
  for(const pair of [[false,0],[true,1]] as const){const {state}=attempt(undefined,pair[0],pair[1]);const q=reviewQueue(state,allExercises,defaultReview(),time+100);expect(q.items[0].due).toBe(true);expect(q.items[0].delay).toBe(0);expect(q.items[0].exercise).toBeDefined();}
  const {state}=attempt();expect(reviewQueue(state,allExercises,defaultReview(),time+100).items[0].delay).toBe(1);
 });
 it('handles rollback, overdue dates, exhausted banks and cleared/paused recommendations without touching notes',()=>{
  const {state}=attempt();state.notes['foundations-11']='preserve';const s=defaultReview();s.lastClock=time+10*day;
  const q=reviewQueue(state,allExercises,s,time-5*day);expect(q.clockAdjusted).toBe(true);expect(q.items[0].daysOverdue).toBe(9);
  for(const e of allExercises.filter(e=>e.conceptId===q.items[0].conceptId))state.exposures[e.id+'@'+e.version]={...Object.values(state.exposures)[0],sessionId:'known'};
  expect(reviewQueue(state,allExercises,s,time).items[0].fresh).toBe(false);expect(reviewQueue(state,allExercises,{...s,paused:true},time).paused).toBe(true);
  expect(reviewQueue(state,allExercises,{...s,clearedAt:time+1},time+day).items).toHaveLength(0);expect(state.notes['foundations-11']).toBe('preserve');
 });
 it('preserves future/corrupt preference bytes and survives quota failures',()=>{
  const map=new Map([[REVIEW_KEY,'{"schema":9}']]),store={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
  expect(readReview(store).writable).toBe(false);expect(saveReview(store,defaultReview())).toBe(false);expect(map.get(REVIEW_KEY)).toBe('{"schema":9}');map.clear();expect(saveReview({...store,setItem(){throw Error('quota');}},defaultReview())).toBe(false);
 });
 it('selects four prerequisite topics from guided/remediation pools and keeps diagnostic evidence separate',()=>{
  const items=diagnosticItems(emptyAcademy(),allExercises);expect(items).toHaveLength(4);expect(items.every(i=>i.fresh&&['guided','practice'].includes(i.exercise!.role))).toBe(true);
  let state=emptyAcademy();for(const [i,item]of items.entries()){const e=item.exercise!,start=beginExercise(state,e,'diag-'+i,time+i,0);state=recordAttempt(start.state,e,start.session,answerKey(e),time+10+i,undefined,'diagnostic').state;expect(conceptEvidence(state,e.conceptId,e.version).passed).toBe(false);}
  expect(placementSummary(state).every(r=>r.reason==='correct')).toBe(true);expect(parseAcademy(JSON.stringify(state))).toEqual(state);
 });
 it('reports beginner, mixed, assisted, advanced and skipped checks without a permanent learner label',()=>{
  expect(placementSummary(emptyAcademy()).every(r=>r.reason==='not-checked')).toBe(true);
  const {state,e}=attempt('diagnostic',false);expect(placementSummary(state).find(r=>r.unitId===e.unitId)!.reason).toBe('refresh');state.attempts[0].hints=1;expect(placementSummary(state).find(r=>r.unitId===e.unitId)!.reason).toBe('assisted');
  state.attempts[0].hints=0;state.attempts[0].grade.correct=true;expect(placementSummary(state).find(r=>r.unitId===e.unitId)!.reason).toBe('correct');
 });
});

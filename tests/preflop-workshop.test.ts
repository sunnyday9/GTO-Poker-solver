import { describe, expect, it } from 'vitest';
import { preflopCases, preflopFamilies, preflopAnalysis, preflopLedger, preflopClassRows } from '../src/tutorial/preflop-cases';
import { gradeExercise } from '../src/tutorial/exercises';
import { answerKey, exerciseById, learningExercises } from '../src/tutorial/pilot-exercises';
import { rangeMatrix } from '../src/domain/range';
import { card } from '../src/solver/cards';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { beginExercise, recordAttempt, conceptEvidence } from '../src/tutorial/learning-records';
import { exportWorkbook, parseWorkbook, previewWorkbook, readableWorkbook } from '../src/tutorial/workbook';
describe('bounded contextual preflop families',()=>{
 it('supplies seven paired families with bilingual complete inputs, responses and scope',()=>{
  expect(preflopFamilies).toHaveLength(7);expect(preflopCases).toHaveLength(14);expect(learningExercises).toHaveLength(392);
  for(const f of preflopFamilies){expect(f.cases.map(c=>c.exercise.role)).toEqual(['guided','transfer']);
   for(const c of f.cases){expect(c.exercise.basis).toBe('authored-hypothesis');expect(gradeExercise(c.exercise,answerKey(c.exercise)).correct).toBe(true);expect(exerciseById(c.id)).toBe(c.exercise);
    for(const locale of ['en','zh-CN'] as const){expect(c.exercise.prompt[locale]).toContain(c.hole.join(' '));expect(c.exercise.prompt[locale]).toContain(c.range[0].cards.join(''));expect(c.exercise.explanation[locale]).toContain(locale==='en'?'not a GTO recommendation':'不是 GTO 建议');}
   }
  }
 });
 it('changes one declared parameter per pair while keeping action sets, support, units and seating fixed',()=>{
  for(const f of preflopFamilies){const [a,b]=f.cases;if(f.id!=='position')expect(a.hero).toBe(b.hero);expect(a.hole).toEqual(b.hole);if(f.id!=='position')expect(a.history).toEqual(b.history);expect(a.stack).toBe(b.stack);expect(a.raiseTo).toBe(b.raiseTo);expect(a.call).toBe(b.call);expect(a.range.map(r=>r.cards)).toEqual(b.range.map(r=>r.cards));expect(a.range.map(r=>r.assumedShare)).toEqual(b.range.map(r=>r.assumedShare));
   const changed=[a.hero!==b.hero,a.foldRate!==b.foldRate,a.ante!==b.ante,JSON.stringify(a.range.map(r=>r.weight))!==JSON.stringify(b.range.map(r=>r.weight))];expect(changed.filter(Boolean)).toHaveLength(1);
   expect(preflopAnalysis(a).actions.map(x=>x.id)).toEqual(preflopAnalysis(b).actions.map(x=>x.id));
  }
 });
 it('derives legal seat order, existing pots, full increments and newly paid amounts',()=>{
  const roots=preflopFamilies.map(f=>preflopAnalysis(f.cases[0]));
  expect(roots.map(r=>r.pot)).toEqual([1.5,4,4,12,3.7,1.5,1.5]);roots.forEach((r,i)=>expect(r.minimumRaiseTo).toBeCloseTo([2,4,4,13.5,3.4,2,2][i]));
  expect(roots[2].actions.find(x=>x.id==='raise')).toMatchObject({newCost:8,finalPot:18.5});expect(roots[3].actions.find(x=>x.id==='raise')).toMatchObject({newCost:15.5,finalPot:37.5});
  expect(roots[4].actions.find(x=>x.id==='raise')).toMatchObject({newCost:11,finalPot:24.5});
  const ante=preflopAnalysis(preflopFamilies[5].cases[1]);expect(ante.pot).toBe(2.5);expect(ante.currentBet).toBe(1);expect(ante.seats.find(s=>s.seat==='BB')).toMatchObject({paid:1,ante:1});
 });
 it('reverses only the conditional comparisons justified by each paired input',()=>{
  expect(preflopFamilies.map(f=>f.cases.map(c=>preflopAnalysis(c).best.id))).toEqual([['fold','raise'],['fold','call'],['call','raise'],['fold','raise'],['fold','raise'],['fold','raise'],['fold','fold']]);
  const [a,b]=preflopFamilies[1].cases.map(preflopAnalysis);expect(a.share).toBeCloseTo(.2675);expect(b.share).toBeCloseTo(.3625);expect(a.actions[1].ev).toBeCloseTo(.2675*5.5-1.5);expect(b.actions[1].ev).toBeCloseTo(.3625*5.5-1.5);
  const [lo,hi]=preflopFamilies[5].cases.map(preflopAnalysis);expect(lo.best.ev).toBe(0);expect(hi.best.ev).toBeCloseTo(.365);
 });
 it('validates physical range alternatives, exact class partitions and blocker removal independently of action frequencies',()=>{
  for(const c of preflopCases){for(const r of c.range)expect(new Set([...c.hole,...r.cards].map(card)).size).toBe(4);const rows=rangeMatrix().flatMap(h=>preflopClassRows(c,h.label));expect(rows).toHaveLength(1326);expect(rows.filter(r=>!r.blocked)).toHaveLength(1225);expect(rows.reduce((s,r)=>s+r.weight,0)).toBeCloseTo(c.range.reduce((s,r)=>s+r.weight,0));}
  const blocker=preflopFamilies[2].cases[0];expect(preflopClassRows(blocker,'AA').filter(r=>!r.blocked)).toHaveLength(3);expect(preflopClassRows(blocker,'AKs').filter(r=>!r.blocked)).toHaveLength(3);expect(preflopClassRows(blocker,'AKo').filter(r=>!r.blocked)).toHaveLength(9);
 });
 it('rejects out-of-turn actions, undersized raises, excess stack risk and ended histories',()=>{
  const c=preflopFamilies[3].cases[0];expect(()=>preflopAnalysis({...c,raiseTo:13})).toThrow();expect(()=>preflopAnalysis({...c,raiseTo:41})).toThrow();expect(()=>preflopLedger({...c,history:[{seat:'HJ'}]})).toThrow();expect(()=>preflopLedger({...c,history:[{seat:'UTG',to:1.5}]})).toThrow();
  const response=answerKey(c.exercise) as Record<string,{value:string;unit:string}>;expect(gradeExercise(c.exercise,{...response,minimum:{value:'13.499',unit:'BB'}}).correct).toBe(false);
  expect(()=>preflopLedger({...c,history:[{seat:'UTG'},{seat:'HJ'},{seat:'CO'},{seat:'BTN'},{seat:'SB'}]})).toThrow();
 });
 it('restores and regrades workshop transfer responses without creating independent evidence or new imported transfer',()=>{
  const c=preflopFamilies[0].cases[1],start=beginExercise(emptyAcademy(),c.exercise,'workshop-transfer',10,12),state=recordAttempt(start.state,c.exercise,start.session,answerKey(c.exercise),20).state;
  expect(conceptEvidence(state,c.exercise.conceptId,1)).toMatchObject({passed:false,independentCases:0,transferCases:1});const imported=previewWorkbook(emptyAcademy(),parseWorkbook(exportWorkbook(state,30)),40);expect(imported.unsupported).toBe(0);expect(imported.state.attempts[0].grade.correct).toBe(true);expect(conceptEvidence(imported.state,c.exercise.conceptId,1).transferCases).toBe(0);
  expect(readableWorkbook(state,'zh-CN')).toContain(c.range[0].cards.join(''));const damaged=structuredClone(state);(damaged.attempts[0].response as Record<string,{value:string;unit:string}>)['ev-raise'].value='999';expect(previewWorkbook(emptyAcademy(),damaged,40).state.attempts[0].grade.correct).toBe(false);
 });
});

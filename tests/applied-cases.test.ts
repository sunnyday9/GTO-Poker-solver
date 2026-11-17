import { describe, expect, it } from 'vitest';
import { postflopWorkshop, rangeMetrics, matchedPlan } from '../src/tutorial/postflop-cases';
import { mttWorkshop, mttModels, allInValue } from '../src/tutorial/mtt-cases';
import { gradeExercise } from '../src/tutorial/exercises';
import { answerKey, exerciseById } from '../src/tutorial/pilot-exercises';
import { icmEquity } from '../src/tutorial/small-field-icm';
import { card } from '../src/solver/cards';
describe('board/range and tournament applied cases',()=>{
 it('registers all paired families with complete bilingual input records and valid answer keys',()=>{
  expect(postflopWorkshop.families).toHaveLength(8);expect(mttWorkshop.families).toHaveLength(6);
  for(const w of [postflopWorkshop,mttWorkshop])for(const family of w.families){expect(family.cases).toHaveLength(2);for(const c of family.cases){expect(exerciseById(c.id)).toBe(c.exercise);expect(gradeExercise(c.exercise,answerKey(c.exercise)).correct).toBe(true);for(const lang of ['en','zh-CN'] as const)for(const value of [c.intro,c.reasoning,c.writing,c.exercise.prompt])expect(value[lang].trim()).not.toBe('');}}
 });
 it('enumerates finite runout equity with ties and separates current nuts concentration',()=>{
  const hero=[{cards:['As','Ad'],weight:1}],opponent=[{cards:['Ks','Kd'],weight:1}];
  const result=rangeMetrics(['Ac','7h','2d'],hero,opponent,[['9c','Tc'],['4s','8d']]);expect(result.equity).toBe(1);expect(result.nutMass).toBe(1);
  const board=['As','Kh','Qd','Jc','Ts'],tie=rangeMetrics(board,[{cards:['2c','3d'],weight:1}],[{cards:['4c','5d'],weight:1}],[[]]);expect(tie.equity).toBe(.5);
  expect(()=>rangeMetrics(['Ac','7h','2d'],hero,opponent,[['As','Tc']])).toThrow();
 });
 it('keeps the earlier turn prediction packet free of an announced actual future outcome',()=>{
  const [before,after]=postflopWorkshop.families.find(f=>f.id==='turn-update')!.cases;expect(before.board).toHaveLength(3);expect(after.board).toHaveLength(4);expect(after.future).toBe(true);expect(before.intro.en).not.toContain('actual turn2h');expect(before.exercise.id).not.toBe(after.exercise.id);
 });
 it('conserves total chips for both multi-street plans and rejects a wager beyond remaining stack',()=>{
  for(const bets of [[3,8,10],[5,10,15]])for(const row of matchedPlan(10,30,bets))expect(row.pot+2*row.stack).toBe(70);
  expect(matchedPlan(10,30,[5,10,15]).at(-1)).toMatchObject({pot:70,stack:0});expect(()=>matchedPlan(10,30,[10,21])).toThrow();
  const dry=postflopWorkshop.families[0].cases[0].tables.find(t=>t.title.en.startsWith('Conditional hand-by-hand'))!.rows[0];expect(Number(dry[3])).toBeLessThan(Number(dry[2]));
 });
 it('conserves all complete-field branch stacks and prize equities before probability weighting',()=>{
  for(const m of mttModels){const sum=m.stacks.reduce((a,b)=>a+b,0);for(const stacks of [m.value.fold,m.value.win,m.value.lose]){expect(stacks.reduce((a,b)=>a+b,0)).toBeCloseTo(sum);expect(stacks.reduce((s,_,i)=>s+icmEquity(stacks,m.payouts,i),0)).toBeCloseTo(m.payouts.reduce((a,b)=>a+b,0));}
   expect(m.value.utility).toBeCloseTo(m.value.prize+m.value.cash);expect(m.value.after).toBeCloseTo(m.p*m.value.winPrize+(1-m.p)*m.value.losePrize);}
 });
 it('pays bounty only for actual elimination, separates cash/carry and keeps mystery activation distinct',()=>{
  const [cover,covered]=mttModels.filter(m=>m.id.includes('pko'));expect(cover.value.win[1]).toBe(0);expect(cover.value.cash).toBe(10);expect(cover.value.carry).toBe(10);expect(covered.value.win[1]).toBe(4);expect(covered.value.cash).toBe(0);
  const [inactive,active]=mttModels.filter(m=>m.id.includes('mystery'));expect(inactive.value.cash).toBe(0);expect(active.value.cash).toBe(5);expect(active.value.utility-inactive.value.utility).toBeCloseTo(5);
 });
 it('retains the special equal-ticket terminal result and validates physical chance outcomes',()=>{
  const flat=mttModels.find(m=>m.id==='mtt-satellite-1')!;expect(flat.value.prize).toBe(0);expect(flat.value.chip).toBeCloseTo(.5);
  expect(allInValue([10,10,10],[50,30,20],.5,.5).after).toBeCloseTo(95/3);
  for(const board of [['Ac','7h','2d','9c','3s'],['2c','7h','9d','Ts','3c']])expect(new Set([...board,'As','Kd','Qs','Qd'].map(card)).size).toBe(9);
 });
});

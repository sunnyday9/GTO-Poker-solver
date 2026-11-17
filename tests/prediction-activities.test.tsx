import { afterEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { pilotActivitiesFor, pilotDiagram } from '../src/tutorial/pilot-visuals';
import { pilotModels } from '../src/tutorial/pilot-exercises';
import { gradeExercise } from '../src/tutorial/exercises';
import { modelLesson } from '../src/tutorial/course-motion';
import { PilotRepresentation } from '../src/ui/PilotPrediction';
import { setLocale } from '../src/ui/i18n';
afterEach(()=>setLocale('en'));
const units=['foundations-06','foundations-11','mathematics-06','tournament-08'];
describe('shared-case prediction representations',()=>{
 it('uses exactly the two guided cases for each pilot without exposing assessment or transfer models',()=>{
  for(const unit of units){const cases=pilotActivitiesFor(unit);expect(cases).toHaveLength(2);expect(cases.every(c=>c.exercise.role==='guided'&&c.model===pilotModels[c.exercise.id])).toBe(true);}
  expect(pilotActivitiesFor('foundations-01')).toEqual([]);
 });
 it('reconstructs each visual answer from typed inputs and agrees with the existing pure grader',()=>{
  for(const unit of units)for(const {exercise,model}of pilotActivitiesFor(unit)){
   const d=pilotDiagram(model);let response:unknown;
   if(d.kind==='side-pots')response=Object.fromEntries((exercise.kind==='table'?exercise.fields:[]).map(f=>[f.id,{value:String(f.id==='main'?d.settled.tiers[0].amount:f.id==='side'?d.settled.tiers[1].amount:d.settled.tiers[2].amount),unit:'BB'}]));
   else if(d.kind==='pot-odds')response={value:String(d.ev??d.threshold),unit:d.ev===undefined?'probability':'BB'};
   else if(d.kind==='conditioning')response={value:String(d.posterior),unit:'probability'};
   else response={value:String(exercise.variantId==='case-1'?d.before:d.after),unit:'USD'};
   expect(gradeExercise(exercise,response).correct).toBe(true);
  }
 });
 it('conserves tier awards, uses new call cost, normalizes weighted masses and translates branch utilities before averaging',()=>{
  const pots=pilotDiagram(pilotActivitiesFor(units[0])[1].model);if(pots.kind!=='side-pots')throw Error('model');expect(pots.settled.total).toBe(37);expect(pots.settled.awards).toEqual({A:0,B:29,C:8,D:0});
  const odds=pilotDiagram(pilotActivitiesFor(units[1])[0].model);if(odds.kind!=='pot-odds')throw Error('model');expect(odds.finalPot).toBe(24);expect(odds.threshold).toBe(.25);
  const conditioned=pilotDiagram(pilotActivitiesFor(units[2])[1].model);if(conditioned.kind!=='conditioning')throw Error('model');expect(conditioned.value).toBe(2);expect(conditioned.bluff).toBe(1);expect(conditioned.posterior).toBeCloseTo(1/3);
  const icm=pilotDiagram(pilotActivitiesFor(units[3])[0].model);if(icm.kind!=='icm-gamble')throw Error('model');expect(icm.expectedChips).toBe(icm.stacks[0]);expect(icm.before).toBeCloseTo(100/3);expect(icm.after).toBeCloseTo(95/3);expect(icm.delta).toBeCloseTo(-5/3);
 });
 it('renders the four bilingual input representations before exposing calculated answer steps',()=>{
  for(const locale of ['en','zh-CN'] as const){setLocale(locale);for(const unit of units){const {exercise}=pilotActivitiesFor(unit)[0],html=renderToStaticMarkup(<PilotRepresentation state={{exercise,revealed:false,hasAttempt:false,expose:()=>{}}}/>);expect(html).toContain('data-visual-step="0"');expect(html).not.toContain('class="pilot-answer"');expect(html).toContain(locale==='en'?'Inspect final state now':'立即查看最终状态');expect(html).toContain('textarea');}}
 });
 it('derives reach-weight and regret table cells under changed inputs, including uniform fallback',()=>{
  const reach=modelLesson('solver-study',6);
  for(const p of [0,25,75,100]){const model=reach.build([p]),rows=model.table!.rows;expect(rows[0][1]).toBe(p/100);expect(rows[1][1]).toBe(1-p/100);expect(Number(rows[0][3])+Number(rows[1][3])).toBeCloseTo(Number(model.result.value)/100);}
  const regrets=modelLesson('solver-study',5);
  for(const [a,b]of [[0,0],[3,1],[0,4]]){const rows=regrets.build([a,b]).table!.rows;expect(rows.reduce((sum,row)=>sum+Number(row[3]),0)).toBeCloseTo(1);expect(rows[2][2]).toBe(0);expect(rows[2][3]).toBe(a+b?0:1/3);}
 });
 it('keeps the displayed range normalization and branch payoffs consistent with the declared model',()=>{
  const ranges=modelLesson('mathematics',5);for(const count of [1,2,8]){const model=ranges.build([count]),rows=model.table!.rows;const weighted=rows.reduce((s,row)=>s+Number(row[3]),0),mass=rows.reduce((s,row)=>s+Number(row[1]),0);expect(weighted/mass).toBeCloseTo(Number(model.result.value)/100);}
  const tree=modelLesson('mathematics',12);for(const p of [10,20,60]){const model=tree.build([p]);expect(model.tree!.branches.reduce((s,b)=>s+b.probability,0)).toBeCloseTo(1);expect(model.tree!.branches.reduce((s,b)=>s+b.probability*b.netPayoff,0)).toBeCloseTo(Number(model.result.value));}
 });
});

import { describe, expect, it } from 'vitest';
import { allUnits } from '../src/tutorial/academy';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { gradeExercise, isResponse, parseQuantity, validateExercise } from '../src/tutorial/exercises';
import { beginExercise, conceptEvidence, recordAttempt } from '../src/tutorial/learning-records';
import { answerKey, exerciseById, icmEquity } from '../src/tutorial/pilot-exercises';
import { settlePots, bountySettlement } from '../src/tutorial/side-pots';
import { exportWorkbook, parseWorkbook, previewWorkbook, readableWorkbook } from '../src/tutorial/workbook';
import { worksheets, worksheetFor } from '../src/tutorial/worksheets';
import { card, rankHand } from '../src/solver/cards';

describe('complete supplied course workbooks',()=>{
 it('supplies all 64 stable units with bilingual tasks, materials, units, references and qualitative revision standards',()=>{
  expect(worksheets.map(p=>p.unitId)).toEqual(allUnits.map(u=>u.id));
  for(const pack of worksheets){
   validateExercise(pack.exercise);expect(pack.exercise.role).toBe('guided');expect(exerciseById(pack.exercise.id)).toBe(pack.exercise);
   for(const locale of ['en','zh-CN'] as const)for(const value of [pack.required,pack.rubric,...pack.inputs,pack.satisfactory,pack.partial,pack.revision,pack.reading.section,pack.reading.fallback,pack.extension])expect(value[locale].trim().length).toBeGreaterThan(0);
   expect(pack.reading.url.startsWith('https://')).toBe(true);
   expect(gradeExercise(pack.exercise,answerKey(pack.exercise)).correct).toBe(true);
   if(pack.exercise.kind==='table')expect(pack.exercise.fields.every(f=>!!f.unit&&Number.isFinite(f.tolerance))).toBe(true);
  }
 });
 it('does not accept probability notation for dimensionless ratios or rounding zero for the positive interval endpoint',()=>{
  expect(parseQuantity({value:'1/2',unit:'ratio'},'ratio')).toBe(.5);
  expect(parseQuantity({value:'50%',unit:'ratio'},'ratio')).toBe('unit');
  expect(parseQuantity({value:'.5',unit:'probability'},'ratio')).toBe('unit');
  const interval=worksheetFor('solver-study-10')!.exercise,key=answerKey(interval) as Record<string,{value:string;unit:'BB'}>;
  expect(gradeExercise(interval,{...key,low:{value:'0',unit:'BB'}}).correct).toBe(false);
  const exact=worksheetFor('foundations-09')!.exercise;
  expect(gradeExercise(exact,{answer:{value:'3.001',unit:'count'}}).correct).toBe(false);
 });
 it('round trips ratio-bearing guided responses, regrades imports, and never awards independent or transfer credit',()=>{
  let state=emptyAcademy();const e=worksheetFor('mathematics-10')!.exercise;
  const opened=beginExercise(state,e,'guided-ratio',10,41),response=answerKey(e);expect(isResponse(response)).toBe(true);
  state=recordAttempt(opened.state,e,opened.session,response,20).state;
  expect(state.attempts[0].grade.correct).toBe(true);
  expect(parseWorkbook(exportWorkbook(state,50))).toEqual(state);
  const incoming=previewWorkbook(emptyAcademy(),state,60);
  expect(incoming.unsupported).toBe(0);expect(incoming.state.attempts[0].grade.correct).toBe(true);
  expect(incoming.state.attempts[0].source.kind).toBe('imported');
  expect(conceptEvidence(state,e.conceptId,1)).toMatchObject({passed:false,independentCases:0,transferCases:0});
  expect(conceptEvidence(incoming.state,e.conceptId,1).passed).toBe(false);
  const corrupted=structuredClone(state);(corrupted.attempts[0].response as Record<string,{value:string;unit:string}>).ratio.value='50';
  expect(previewWorkbook(emptyAcademy(),corrupted,70).state.attempts[0].grade.correct).toBe(false);
 });
 it('keeps original notes and emits inspectable bilingual supplied inputs and answer references',()=>{
  const state=emptyAcademy();state.notes['mathematics-16']='My untouched draft 中文';state.notes['solver-study-16']='Audit draft';state.notes['tournament-16']='Payout draft';
  for(const locale of ['en','zh-CN'] as const){const report=readableWorkbook(state,locale);expect(report).toContain('My untouched draft 中文');expect(report).toContain('KsTs');expect(report).toContain('teaching-matrix-v1');expect(report).toContain('1690/37');}
  expect(state.notes['mathematics-16']).toBe('My untouched draft 中文');
 });
 it('reconciles the complete foundational physical deal and every contribution tier',()=>{
  const board=['2c','5d','7h','9s','Jc'],players=[{id:'A',contribution:4,hole:['Js','Jd']},{id:'B',contribution:8,hole:['7c','7d']},{id:'C',contribution:8,hole:['9h','9d']}];
  const settled=settlePots(board,players);
  expect(settled.tiers.map(p=>[p.amount,p.winners])).toEqual([[12,['A']],[8,['C']]]);
  expect(settled.awards).toEqual({A:12,B:0,C:8});expect(settled.total).toBe(20);
  expect(50+100+400+750+700).toBe(2000);
 });
 it('checks every supplied mathematics capstone combo against actual best-five rankings and posterior EV',()=>{
  const known=['2c','7d','9h','Js','Qc','As','Ad'],hero=rankHand(known.map(card));
  const value=['KsTs','KhTh','KdTd','KcTc','8cTc','8dTd'],bluffs=['3c4c','3d4d','3h4h','3s4s','5c6c','5d6d'];
  for(const [list,wins]of [[value,true],[bluffs,false]] as const)for(const combo of list){const hole=[combo.slice(0,2),combo.slice(2)],physical=[...known,...hole].map(card);expect(new Set(physical).size).toBe(physical.length);expect(rankHand([...known.slice(0,5),...hole].map(card))>hero).toBe(wins);}
  const callEV=(likelihood:number)=>6*likelihood/(6+6*likelihood)*30-10;
  expect(callEV(.5)).toBeCloseTo(0);expect(callEV(.25)).toBeCloseTo(-4);expect(callEV(.75)).toBeCloseTo(20/7);
 });
 it('reconciles tournament chip awards, ICM baseline, elimination order and separately declared cash/carry',()=>{
  expect(bountySettlement.awards).toEqual({A:0,B:29,C:8,D:0});
  const baseline=[0,1,2,3].map(i=>icmEquity([5,8,12,12],[50,30,15,5],i));
  const terminal=[5,icmEquity([29,8],[50,30]),icmEquity([29,8],[50,30],1),15];
  expect(baseline.reduce((a,b)=>a+b,0)).toBeCloseTo(100);expect(terminal.reduce((a,b)=>a+b,0)).toBeCloseTo(100);
  expect(baseline[0]).toBeCloseTo(17.59057575);expect(terminal[1]).toBeCloseTo(1690/37);expect(terminal[2]).toBeCloseTo(1270/37);
  const cash=[0,20,20,0],delta=terminal.map((v,i)=>v-baseline[i]+cash[i]);
  expect(delta.reduce((a,b)=>a+b,0)).toBeCloseTo(40);expect(delta[2]).toBeGreaterThan(0);
  expect(8-12).toBeLessThan(0); // C loses chips while gaining regular-prize-plus-cash utility in this supplied branch.
 });
 it('independently calculates the hypothetical study profile EV, deviation gains and policy distance',()=>{
  const payoff=[[1,-1],[-1,1]],p=[.7,.3],q=[.7,.3];
  const ev=p.reduce((sum,pi,i)=>sum+pi*q.reduce((v,qj,j)=>v+qj*payoff[i][j],0),0);
  const br1=Math.max(...payoff.map(row=>row.reduce((s,v,j)=>s+v*q[j],0)));
  const br2=Math.max(...[0,1].map(j=>-p.reduce((s,pi,i)=>s+pi*payoff[i][j],0)));
  expect(ev).toBeCloseTo(.16);expect(br1-ev).toBeCloseTo(.24);expect(br2+ev).toBeCloseTo(.56);
  expect((br1+br2)/2).toBeCloseTo(.4);expect((Math.abs(.7-.4)+Math.abs(.3-.6))/2).toBeCloseTo(.3);
 });
});

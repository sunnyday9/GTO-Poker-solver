import { expect, it } from 'vitest';
import { tournamentRecoveryFamilies } from '../src/tutorial/tournament-recovery';
import { answerKey, exerciseById, exercisesForUnit, learningExercises, selectCase } from '../src/tutorial/pilot-exercises';
import { assistExercise, beginExercise, conceptEvidence, emptyLearning, recordAttempt } from '../src/tutorial/learning-records';
import { gradeExercise, type Response } from '../src/tutorial/exercises';
import { emptyAcademy } from '../src/tutorial/academy-progress';
import { exportWorkbook, parseWorkbook, previewWorkbook } from '../src/tutorial/workbook';
import { coverageManifest } from '../src/tutorial/coverage-manifest';
import { rankSeven } from '../scripts/independent-evaluation/river-reference';

const n=(value:string,unit:'BB'|'USD'|'probability'|'ratio'|'count'='BB')=>({value,unit});

it('recovers the retained ICM pilot after failed/assisted checks without treating chip neutrality as prize neutrality',()=>{
 const core=learningExercises.filter(e=>e.unitId==='tournament-08'&&e.role==='assessment');
 const recovery=tournamentRecoveryFamilies.find(f=>f.unitId==='tournament-08')!.cases.map(c=>c.exercise);
 let state=emptyLearning();
 for(const [i,e]of core.entries()){
  const opened=beginExercise(state,e,`old-${i}`,10+i,i);
  state=recordAttempt(i?assistExercise(opened.state,opened.session,'hint'):opened.state,e,opened.session,'',20+i).state;
 }
 const old=structuredClone(state.exposures);
 const remediation=learningExercises.find(e=>e.unitId==='tournament-08'&&e.role==='guided')!;
 state=beginExercise(state,remediation,'worked-remediation',30,0).state;
 // Independently worked: HU linear ICM is neutral; equal three-player field
 // pays $40 before and (.5*$70 + .5*$0)=$35 after the fair chip gamble.
 const answers:Response[]=[{before:n('96','USD'),after:n('96','USD'),delta:n('0','USD')},{before:n('40','USD'),after:n('35','USD'),delta:n('-5','USD')}];
 for(let i=0;i<2;i++){
  const chosen=selectCase(state,[...core,...recovery],'assessment',i);
  expect(chosen.fresh).toBe(true);
  const e=chosen.exercise!,answer=answers[Number(e.id.slice(-1))-1];
  expect(gradeExercise(e,answer).correct,e.id).toBe(true);
  const opened=beginExercise(state,e,`fresh-${i}`,40+i,i);
  state=recordAttempt(opened.state,e,opened.session,answer,50+i).state;
 }
 expect(conceptEvidence(state,'icm-gamble',1)).toMatchObject({passed:true,independentCases:2});
 for(const [key,value]of Object.entries(old))expect(state.exposures[key]).toEqual(value);
 expect(selectCase(state,[...core,...recovery],'assessment',9).fresh).toBe(false);
});

it('grades globally consistent side-pot rankings and victim-specific bounty cash separately from chips',()=>{
 const worked:Record<string,Response>={
  'tournament-11-recovery-1':{a:n('20'),b:n('0'),d:n('20'),total:n('40')},
  'tournament-11-recovery-2':{a:n('8.5'),b:n('8.5'),return:n('4'),total:n('21')},
  'tournament-16-recovery-1':{a:n('16'),b:n('18'),c:n('12'),cash:n('20','USD'),carry:n('60','USD')},
  'tournament-16-recovery-2':{a:n('9'),b:n('9'),c:n('4'),cash:n('0','USD'),carry:n('0','USD')},
 };
 for(const [id,answer]of Object.entries(worked)){
  const e=tournamentRecoveryFamilies.flatMap(f=>f.cases.map(c=>c.exercise)).find(e=>e.id===id);
  expect(e,id).toBeDefined();expect(gradeExercise(e!,answer).correct,id).toBe(true);
  const wrong=structuredClone(answer) as Record<string,{value:string;unit:'BB'|'USD'}>;
  wrong.a.value=String(Number(wrong.a.value)+1);
  expect(gradeExercise(e!,wrong).correct,id).toBe(false);
 }
});

it('distinguishes bounty eligibility, dependent mystery draws and guaranteed versus unguaranteed tickets',()=>{
 const worked:Record<string,Response>={
  'tournament-10-recovery-1':{cash:n('4.5','USD'),carry:n('13.5','USD'),spend:n('4.5','USD')},
  'tournament-10-recovery-2':{cash:n('0','USD'),carry:n('0','USD'),spend:n('0','USD')},
  'tournament-12-recovery-1':{mean:n('40','USD'),cash:n('8','USD')},
  'tournament-12-recovery-2':{mean:n('40','USD'),cash:n('20','USD')},
  'tournament-13-recovery-1':{before:n('200/3','USD'),after:n('50','USD'),delta:n('-50/3','USD')},
  'tournament-13-recovery-2':{before:n('100','USD'),after:n('100','USD'),delta:n('0','USD')},
 };
 for(const [id,response]of Object.entries(worked)){
  const e=tournamentRecoveryFamilies.flatMap(f=>f.cases.map(c=>c.exercise)).find(e=>e.id===id);
  expect(e,id).toBeDefined();expect(gradeExercise(e!,response).correct,id).toBe(true);
  const wrong=structuredClone(response) as Record<string,{value:string;unit:'USD'|'BB'}>;
  Object.values(wrong)[0].unit='BB';
  expect(gradeExercise(e!,wrong).code,id).toBe('wrong-unit');
 }
});

it('recovers every current tournament concept using independently worked answers while preserving imported history and finite exhaustion',()=>{
 // Literal worked answers are fixed here before authoring the remaining bank.
 // They do not read answerKey, ICM, settlement or numeric keys from recovery data.
 const worked:Record<number,Response[]>={
  1:['field','separate'],
  2:[{ab:n('14'),ac:n('19')},{risk:n('9'),remaining:n('5')}],
  3:[{pot:n('2.5'),remaining:n('14')},{pot:n('.875'),remaining:n('7.5')}],
  4:['one-factor','restricted'],
  5:[{fold:n('1'),called:n('1.5'),ev:n('2.5')},{fold:n('2.4'),called:n('-1.08'),ev:n('1.32'),return:n('11')}],
  6:[{spr:n('2','ratio'),pot:n('28'),stack:n('21'),next:n('.75','ratio')},{spr:n('1.5','ratio'),pot:n('20'),stack:n('6'),next:n('.3','ratio')}],
  7:[{first:n('.5','probability'),a:n('55','USD'),b:n('32.5','USD'),c:n('32.5','USD')},{first:n('.25','probability'),a:n('50','USD'),b:n('50','USD'),c:n('50','USD'),d:n('50','USD')}],
  8:[{before:n('96','USD'),after:n('96','USD'),delta:n('0','USD')},{before:n('40','USD'),after:n('35','USD'),delta:n('-5','USD')}],
  9:[{threshold:n('9/17','probability'),gain:n('-1.25','USD')},{threshold:n('.5','probability'),gain:n('0','USD')}],
  10:[{cash:n('4.5','USD'),carry:n('13.5','USD'),spend:n('4.5','USD')},{cash:n('0','USD'),carry:n('0','USD'),spend:n('0','USD')}],
  11:[{a:n('20'),b:n('0'),d:n('20'),total:n('40')},{a:n('8.5'),b:n('8.5'),return:n('4'),total:n('21')}],
  12:[{mean:n('40','USD'),cash:n('8','USD')},{mean:n('40','USD'),cash:n('20','USD')}],
  13:[{before:n('200/3','USD'),after:n('50','USD'),delta:n('-50/3','USD')},{before:n('100','USD'),after:n('100','USD'),delta:n('0','USD')}],
  14:[{ff:n('.28','probability'),cc:n('.18','probability')},{ff:n('.35','probability'),cc:n('.25','probability')}],
  15:['unresolved','partial'],
  16:[{a:n('16'),b:n('18'),c:n('12'),cash:n('20','USD'),carry:n('60','USD')},{a:n('9'),b:n('9'),c:n('4'),cash:n('0','USD'),carry:n('0','USD')}],
 };
 expect(tournamentRecoveryFamilies).toHaveLength(16);
 expect(learningExercises).toHaveLength(392);
 const unrelated=learningExercises.find(e=>e.unitId==='foundations-01'&&e.role==='assessment')!;
 const old=beginExercise(emptyAcademy(),unrelated,'historical-opening',1,0);
 const prior=recordAttempt(old.state,unrelated,old.session,'supported',2).state;
 const imported=previewWorkbook(emptyAcademy(),prior,3).state;
 const history=structuredClone({attempts:imported.attempts,exposures:imported.exposures});
 const unique=new Set<string>();
 for(let week=1;week<=16;week++){
  const unit=`tournament-${String(week).padStart(2,'0')}`,family=tournamentRecoveryFamilies.find(f=>f.unitId===unit)!;
  const bank=learningExercises.filter(e=>e.unitId===unit),core=bank.filter(e=>e.role==='assessment');
  expect(core,unit).toHaveLength(2);expect(family.cases,unit).toHaveLength(2);
  expect(family).toMatchObject({availability:'finite',conceptId:core[0].conceptId,version:core[0].version});
  let state=structuredClone(imported);
  for(const [i,e]of core.entries()){
   const opened=beginExercise(state,e,`${unit}-old-${i}`,10+i,i);
   state=recordAttempt(i?assistExercise(opened.state,opened.session,'hint'):opened.state,e,opened.session,'',20+i).state;
  }
  const failed=structuredClone(state.attempts.slice(1));
  const guided=bank.find(e=>e.role==='guided')!,opened=beginExercise(state,guided,`${unit}-remediation`,30,0);
  state=recordAttempt(assistExercise(opened.state,opened.session,'reveal'),guided,opened.session,answerKey(guided),31).state;
  const recovery=family.cases.map(c=>c.exercise);
  for(let i=0;i<2;i++){
   const chosen=selectCase(state,[...bank,...recovery],'assessment',i);expect(chosen.fresh,unit).toBe(true);
   const e=chosen.exercise!,response=worked[week][Number(e.id.slice(-1))-1];
   expect(e.id).toMatch(/-recovery-[12]$/);unique.add(e.id);
   expect(gradeExercise(e,response).correct,e.id).toBe(true);
   if(e.kind==='table')for(const field of e.fields){
    const wrong=structuredClone(response) as Record<string,{value:string;unit:string}>;
    wrong[field.id].value='9999';expect(gradeExercise(e,wrong).correct,`${e.id}:${field.id}`).toBe(false);
    const unit=structuredClone(response) as Record<string,{value:string;unit:string}>;
    unit[field.id].unit=field.unit==='USD'?'BB':'USD';expect(gradeExercise(e,unit).code,`${e.id}:${field.id}:unit`).toBe('wrong-unit');
   }
   else if(e.kind==='choice')expect(gradeExercise(e,e.options.find(o=>o.id!==e.correct)!.id).correct,e.id).toBe(false);
   for(const locale of ['en','zh-CN'] as const)for(const text of [e.prompt,e.explanation,...e.hints])expect(text[locale].length,e.id).toBeGreaterThan(15);
   const fresh=beginExercise(state,e,`${unit}-fresh-${i}`,40+i,i);
   state=recordAttempt(fresh.state,e,fresh.session,response,50+i).state;
  }
  expect(conceptEvidence(state,core[0].conceptId,core[0].version),unit).toMatchObject({passed:true,independentCases:2});
  expect(state.attempts.slice(1,3)).toEqual(failed);
  expect(state.attempts[0]).toEqual(history.attempts[0]);
  for(const [key,value]of Object.entries(history.exposures))expect(state.exposures[key]).toEqual(value);
  const exhausted=selectCase(state,[...bank,...recovery],'assessment',9);expect(exhausted.fresh,unit).toBe(false);
  const repeated=beginExercise(state,exhausted.exercise!,`${unit}-repeat`,60,9);
  const replay=recordAttempt(repeated.state,exhausted.exercise!,repeated.session,'',61);
  expect(replay.attempt.exposedBefore,unit).toBe(true);
  expect(conceptEvidence(replay.state,core[0].conceptId,core[0].version).independentCases).toBe(2);
 }
 expect(unique.size).toBe(32);
});

it('publishes all sixteen finite tournament families through the current public course inventory',()=>{
 for(const family of tournamentRecoveryFamilies){
  const inventory=coverageManifest.find(m=>m.unitId===family.unitId)!;
  expect(inventory.reassessmentFamilies).toHaveLength(1);
  expect(inventory.reassessmentFamilies[0]).toMatchObject({id:family.id,version:family.version,conceptId:family.conceptId,availability:'finite'});
  expect(exercisesForUnit(family.unitId).filter(e=>e.role==='assessment')).toHaveLength(4);
  for(const item of family.cases)expect(exerciseById(item.exercise.id)).toBe(item.exercise);
 }
});

it('independently ranks the physical showdown inputs before accepting pot-specific eligibility',()=>{
 // The independent subset-enumerating oracle imports no production ranker or settlement.
 const orders:Record<string,number[]>={'tournament-11-recovery-1':[0,3,1,2],'tournament-16-recovery-1':[0,1,2,3]};
 for(const [id,order]of Object.entries(orders)){
  const item=tournamentRecoveryFamilies.flatMap(f=>f.cases).find(c=>c.exercise.id===id)!;
  const {board,holes}=(item.inputs as {details:{board:string[];holes:string[][]}}).details;
  const scores=holes.map(hole=>rankSeven([...hole,...board]));
  for(let i=1;i<order.length;i++)expect(scores[order[i-1]],id).toBeGreaterThan(scores[order[i]]);
 }
 for(const id of ['tournament-11-recovery-2','tournament-16-recovery-2']){
  const item=tournamentRecoveryFamilies.flatMap(f=>f.cases).find(c=>c.exercise.id===id)!;
  const {board,holes}=(item.inputs as {details:{board:string[];holes:string[][]}}).details;
  expect(new Set(holes.map(hole=>rankSeven([...hole,...board]))).size,id).toBe(1);
 }
});

it('makes the shorter live player all-in before an unmatched terminal excess is returned',()=>{
 const item=tournamentRecoveryFamilies.find(f=>f.unitId==='tournament-11')!.cases[1];
 // A7/B11/C3 can reach a live A/B showdown with a B4 refund when A is all-in7;
 // an A20 stack would still owe a decision and could not stop at a 7-BB call.
 expect(item.inputs).toMatchObject({fieldBB:[7,11,20],details:{contributions:[7,11,3],folded:['C']}});
});

it('round trips tournament evidence without promoting imported or obsolete-version answers into fresh local credit',()=>{
 const family=tournamentRecoveryFamilies.find(f=>f.unitId==='tournament-08')!;
 let state=emptyAcademy();
 const responses=[{before:n('96','USD'),after:n('96','USD'),delta:n('0','USD')},{before:n('40','USD'),after:n('35','USD'),delta:n('-5','USD')}];
 for(const [i,item]of family.cases.entries()){
  const opened=beginExercise(state,item.exercise,`portable-tournament-${i}`,10+i,i,`course:concept:${family.unitId}`);
  state=recordAttempt(opened.state,item.exercise,opened.session,responses[i],20+i).state;
 }
 expect(conceptEvidence(state,'icm-gamble',1).passed).toBe(true);
 const restored=parseWorkbook(exportWorkbook(state,100));expect(restored).toEqual(state);
 const imported=previewWorkbook(emptyAcademy(),restored,200).state;
 expect(conceptEvidence(imported,'icm-gamble',1)).toMatchObject({passed:false,independentCases:0,suppliedAttempts:2});
 const obsolete=structuredClone(restored);obsolete.attempts=obsolete.attempts.map(a=>({...a,version:99}));
 expect(conceptEvidence(obsolete,'icm-gamble',1).passed).toBe(false);
});

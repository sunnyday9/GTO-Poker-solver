import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {TrainingProfile} from '../solver-accuracy-root-index/profile';
import {strategyFingerprint} from '../solver-accuracy-root-index/state-io';
import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {FiniteRiverResponses} from '../solver-accuracy-policy-population/finite-responses';
import {finiteTrace,referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
import {finiteBudgetContext} from '../solver-accuracy-policy-population/finite-budget';
import {finitePopulationRoundV3} from '../solver-accuracy-policy-population/finite-population-v3';
import {FrozenFinitePolicy} from './frozen-policy';
import {capturePolicies} from './capture';

const protocol=resolve(process.argv[2]),index=Number(process.argv[3]),out=resolve(process.argv[4]),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const manifest=read(join(protocol,'manifest.json')),jobs=read(join(protocol,'jobs.json')),cases=read(join(protocol,'cases.json')),job=jobs[index],c=cases[job.case],f=c.fixture;
for(const[p,h]of Object.entries(manifest.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}for(const[p,h]of Object.entries(manifest.inputs))assert.equal(sha(join(protocol,p)),h);
const start=performance.now(),deadline=start+job.budgetMs,rounds:any[]=[],saved=new Map<string,string>();let policies:FrozenFinitePolicy[][]=[],selected:any=null,status='unstarted',error:string|undefined,stage='initialization',diagnostics:any=null,initialEvaluation:any=null,trainerBefore:string|undefined,trainerAfter:string|undefined;
const write=(name:string,data:unknown)=>writeFileSync(join(out,name),JSON.stringify(data,null,2),{flag:'wx'});
const savePolicy=(p:FrozenFinitePolicy)=>{const name=`component-${p.player}-${p.digest}.json`;if(!saved.has(p.digest)){write(name,{player:p.player,rootScope:p.rootScope,digest:p.digest,rows:p.exportRows()});saved.set(p.digest,name);}return name;};
const fingerprint=()=>policies.map(cs=>cs.map(p=>p.fingerprint()));
const persistSelected=(weights:readonly(readonly number[])[])=>({weights,components:policies.map(cs=>cs.map(p=>({player:p.player,digest:p.digest,file:savePolicy(p)})))});
const span=f.objective==='chip-ev'?f.stacks.reduce((s:number,v:number)=>s+v,0):f.payouts[0],depth=f.stacks.reduce((s:number,v:number)=>s+v,0)+5*f.stacks.length,allowance=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);
let scale=0,algorithmMs=0,historical:TrainingProfile|undefined;
try {
 let source:PolicyReader={policyAt(){throw Error('Own/public required');},policyAtPublic(o){return{frequencies:o.actions.map(()=>1/o.actions.length),covered:false};}};
 if(job.method==='actual-v9'){
  stage='actual-v9-training';const compiled=compileGeneralPosition(c.position),solver=new GeneralSolver(compiled.model,compiled.priors,{seed:job.seed,maxMs:job.budgetMs,maxUpdates:100000,maxInformationSets:250000},compiled.valuation);
  while(performance.now()<deadline&&solver.step()){}
  diagnostics=solver.diagnostics();const trainer=Reflect.get(solver,'trainer'),state=JSON.stringify(trainer.checkpoint());trainerBefore=createHash('sha256').update(state).digest('hex');
  source={policyAt:(p,own,board,history,actions)=>solver.policyAt(p,own,board,history,actions)};
  algorithmMs=performance.now()-start;stage='separate-baseline-evaluation';
  const capture=capturePolicies(new FiniteRiverResponses(f,manifest.oracleLimits),source);policies=capture.policies.map(p=>[p]);initialEvaluation=capture.evaluation;
  trainerAfter=createHash('sha256').update(JSON.stringify(trainer.checkpoint())).digest('hex');assert.equal(trainerAfter,trainerBefore);
  selected=persistSelected(policies.map(()=>[1]));status='evaluated';
 }else{
  if(job.initial.startsWith('historical-')){
   stage='warm-checkpoint-load';assert.equal(sha(job.checkpoint),job.checkpointSha256);const w=read(join(protocol,'witness.json')),compiled=compileGeneralPosition(w.position),profile=new TrainingProfile(compiled,w.seed,performance.now()+120000,w.maxUpdates,w.representation,w.enumerate,w.rootMode);
   profile.trainer.restore(JSON.parse(gunzipSync(readFileSync(job.checkpoint)).toString()));profile.freeze();historical=profile;trainerBefore=strategyFingerprint(profile);source=profile.reader(job.initial==='historical-current'?'current':'average');
  }
  stage='finite-context-and-source-capture';const context=finiteBudgetContext(f,deadline,manifest.oracleLimits),lookupTrace=finiteTrace(f);let capture:ReturnType<typeof capturePolicies>;
  try{capture=capturePolicies(context.game,source);}finally{if(historical){trainerAfter=strategyFingerprint(historical);assert.equal(trainerAfter,trainerBefore);}}
  policies=capture.policies.map(p=>[p]);initialEvaluation=capture.evaluation;
  scale=f.objective==='chip-ev'?context.game.rootPot:f.payouts.reduce((s:number,v:number)=>s+v,0);
  for(let round=0;round<manifest.maximumRounds;round++){
   stage=`population-round-${round}`;const before=fingerprint();let result:ReturnType<typeof finitePopulationRoundV3>;
   try{result=finitePopulationRoundV3(context.game,context.trace,policies.map(cs=>cs.map(p=>({id:p.digest,player:p.player,rootScope:context.trace.scopeKey,reader:p}))),manifest.denominator,{...manifest.metaLimits,deadline});}
   finally{assert.deepEqual(fingerprint(),before);}
   const gate=result.original.gains.every(v=>v+allowance<=.01*scale),record={round,sizes:policies.map(cs=>cs.length),tensorProfiles:result.tensorProfiles,search:result.search,values:result.original.values,bestResponse:result.original.bestResponse,gains:result.original.gains,decomposition:result.decomposition,nodes:result.original.nodes,worlds:result.original.worlds,allPlayerNumericalGateMet:gate,fingerprintsBefore:before,fingerprintsAfter:fingerprint(),elapsedMs:performance.now()-start};
   // Commit the selected profile and matching result only after all table /
   // round writes succeed. Partial files remain evidence on an IO failure.
   const nextSelected=persistSelected(result.search.mixtures);write(`round-${round}.json`,record);selected=nextSelected;rounds.push(record);
   if(performance.now()>=deadline){status='deadline';break;}
   if(gate){status='finite-numerical-gate-met';break;}
   if(round===manifest.maximumRounds-1){status='expansion-limit';break;}
   let additions=0;result.original.responses.forEach((response,p)=>{if(result.decomposition[p].outsideGap<=allowance)return;const policy=new FrozenFinitePolicy(lookupTrace,p,response.rows);if(!policies[p].some(old=>old.digest===policy.digest)){assert.ok(policies[p].length<manifest.maximumPoliciesPerPlayer);policies[p].push(policy);savePolicy(policy);additions++;}});
   if(!additions){status='stalled-no-new-outside-response';break;}
  }
  algorithmMs=performance.now()-start;
  if(algorithmMs>=job.budgetMs&&status==='finite-numerical-gate-met')status='deadline';
 }
}catch(e){error=String(e);algorithmMs=performance.now()-start;status=/deadline/i.test(error)?'deadline':/capacity|limit/i.test(error)?'resource-limit':'error';}
if(selected)write('selected-profile.json',selected);
if(initialEvaluation){const {responses,...compact}=initialEvaluation;write('initial-evaluation.json',compact);if(!scale)scale=f.objective==='chip-ev'?initialEvaluation.rootPot:f.payouts.reduce((s:number,v:number)=>s+v,0);}
const last=rounds.at(-1),gains=last?.gains??initialEvaluation?.gains??null;
write('report.json',{job:index,protocolIntent:manifest.intent??'quality',case:job.case,id:c.id,cohort:c.cohort,method:job.method,initial:job.initial,timingKind:job.timingKind,seed:job.seed,budgetMs:job.budgetMs,status,stage,error,algorithmMs,totalInternalElapsedMs:performance.now()-start,diagnostics,rounds,selectedProfile:!!selected,gains,scale,gate:.01*scale,numericalSensitivityAllowance:allowance,finiteNumericalGateMet:!!gains&&gains.every((v:number)=>v+allowance<=.01*scale),budgetQualifiedCandidate:status==='finite-numerical-gate-met',trainerBefore,trainerAfter,fingerprints:fingerprint(),protocolSha256:sha(join(protocol,'manifest.json')),broadGrade:null,ordinaryPracticeCellsUngraded:64,boundary:'Complete declared finite river wager/range game in floating arithmetic. Warm-start original training excluded; baseline evaluation outside training budget; cold algorithm budget includes context/capture/population/fingerprints but excludes module loading/source hash verification and final report IO. No formal interval, unrestricted/broad, latency or repeated re-solving certification.'});
console.log(JSON.stringify({job:index,id:c.id,status,gains,rounds:rounds.length,algorithmMs}));if(status==='error')process.exitCode=1;

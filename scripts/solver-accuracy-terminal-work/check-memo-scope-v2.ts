import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {cardText} from '../../src/solver/cards';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import {solverFingerprint} from '../solver-accuracy-dense-worlds/observe';
import {createMemoPositionSolver,DEFAULT_MEMO_LIMITS} from './terminal-memo-v3';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const rows:any[]=[],steps=16,budget={seed:419781,maxMs:600000,maxUpdates:1000000,maxInformationSets:250000};
function observe(s:GeneralSolver){
 let calls=0,stopped=false;for(let i=0;i<steps;i++){calls++;if(!s.step()){stopped=true;break;}}
 const d=s.diagnostics(),vector=!!Reflect.get(s,'vector');
 return {calls,stopped,vector,fingerprint:vector?null:solverFingerprint(s),root:s.rootPolicies(),diagnostics:{engine:d.engine,updates:d.updates,informationSets:d.informationSets,rootCovered:d.rootCovered,rootTotal:d.rootTotal,phase:d.phase,traversal:d.traversal,samplingUpdates:d.samplingUpdates,externalTargets:d.externalTargets}};
}
for(let players=2;players<=9;players++)for(const street of ['preflop','flop','turn','river']as const)for(const objective of ['chip-ev','icm']as const){
 const request:GeneralPositionRequest={street,objective,stacks:Array(players).fill(4),button:players-1,smallBlind:1,bigBlind:2,ante:0,board:[48,45,42,39,36].slice(0,{preflop:0,flop:3,turn:4,river:5}[street]).map(cardText),actions:[],ranges:Array.from({length:players},(_,i)=>cardText(2*i)+cardText(2*i+1)),payouts:Array.from({length:players},(_,i)=>(players-i)*100),bettingRules:'contestable-increment-v2'};
 const compiled=compileGeneralPosition(request),baseline=observe(new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation)),variants=[];
 for(const limits of [{...DEFAULT_MEMO_LIMITS,terminalEntries:0,icmEntries:0},{...DEFAULT_MEMO_LIMITS}]){
  const candidate=createMemoPositionSolver(request,budget,limits),actual=observe(candidate.solver);assert.deepEqual(actual,baseline);variants.push({limits,statistics:candidate.statistics()});
 }
 const record={players,street,objective,request,status:'matched',baseline,variants,qualityGrade:null};rows.push(record);writeFileSync(join(out,`cell-${rows.length-1}.json`),JSON.stringify(record,null,2));console.log(JSON.stringify({players,street,objective,completed:rows.length,planned:64,phase:baseline.diagnostics.phase}));
}
const sourceHashes=Object.fromEntries(['scripts/solver-accuracy-terminal-work/terminal-memo-v3.ts','scripts/solver-accuracy-terminal-work/check-memo-scope-v2.ts'].map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',planned:64,terminal:rows.length,stepsRequestedPerRun:steps,rows,sourceHashes,qualityCasesAdded:0,ordinaryPracticeCellsUngraded:64,goalComplete:false,boundary:'Singleton-range synthetic mechanical cells. Private-deal cells match complete trainer/world/action/updater fingerprints; heads-up vector cells are unchanged-dispatch controls checked at roots/declared diagnostics. Resource stops remain explicit; no broad strategy accuracy, all-combo coverage or latency claim.'},null,2));

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import type {PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {FiniteRiverResponses} from './finite-responses';
import {finiteTrace,referenceObservation} from './finite-poker-adapter';
import {IndependentPolicyReaderV2} from './mixture-reader-v2';
import {IndependentMetaGame} from './meta';
import {finitePopulationTensorV3 as finitePopulationTensor,finitePopulationRoundV3 as finitePopulationRound} from './finite-population-v3';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const checks:unknown[]=[],close=(a:readonly number[],b:readonly number[])=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-10));};
const ranks=['A','K','Q','T','7','6','4','3','2'];
const fixture=(n:number):Fixture=>({id:`mechanical-population-${n}`,stacks:Array(n).fill(4),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:Array.from({length:n},(_,p)=>[{cards:[ranks[p]+'d',ranks[p]+'h'],weight:1}]),objective:'chip-ev',payouts:[],bettingRules:'contestable-increment-v2'});
function reader(k:number){return {policyAt(){throw Error('Forbidden');},policyAtPublic(o:PublicObservation){const raw=o.actions.map((_,i)=>1+(i+k+o.history.length)%4),sum=raw.reduce((s,v)=>s+v,0);return {frequencies:raw.map(v=>v/sum),covered:false};}};}
const tensorChecks:unknown[]=[];
for(const n of [2,3,4,9]){
 const f=fixture(n),g=new FiniteRiverResponses(f),trace=finiteTrace(f),count=n===9?1:2;
 const pops=f.stacks.map((_,p)=>Array.from({length:count},(_,k)=>({id:`p${p}c${k}`,player:p,rootScope:trace.scopeKey,reader:reader(k)})));
 const tensor=finitePopulationTensor(g,trace,pops),meta=new IndependentMetaGame(tensor.sizes,tensor.payoffs),weights=pops.map((_,p)=>count===1?[1]:[.2+.1*p,.8-.1*p]);
 const mixed=new IndependentPolicyReaderV2(trace,pops.map((components,p)=>({components,weights:weights[p]}))),actual=g.evaluate((s,h,a)=>mixed.policyAtPublic(referenceObservation(f,s,h,a)).frequencies),expected=meta.evaluate(weights);
 close(actual.values,expected.values);
 if(n===3){assert.throws(()=>finitePopulationTensor(g,trace,pops,{maximumProfiles:1}),/capacity/);assert.throws(()=>finitePopulationTensor(g,trace,pops,{deadline:0}),/deadline/);const wrong=fixture(n);wrong.stacks[0]++;assert.throws(()=>finitePopulationTensor(g,finiteTrace(wrong),pops),/root mismatch/);}
 tensorChecks.push({players:n,profiles:tensor.profiles,nodes:g.nodes,worlds:g.worlds,values:actual.values});
}
checks.push({kind:'real-poker-independent-profile-tensor-versus-behavioral-mixture',tensorChecks});

// Known hidden-world trap: a singleton population falsely has restricted gap0
// although its full gain is1 chip. Inserting the extracted call response must
// enlarge the actual complete-policy population, and close this known toy gap.
const trap:Fixture={...fixture(2),id:'mechanical-population-hidden-world-trap',stacks:[3,3],prefix:['call','check','check','check','check','check','r:1'],ranges:[[{cards:['Kc','Kd'],weight:1}],[{cards:['Ac','Ad'],weight:1},{cards:['Qc','Qd'],weight:1}]]};
const g=new FiniteRiverResponses(trap),trace=finiteTrace(trap),pops=trap.stacks.map((_,p)=>[{id:`uniform-${p}`,player:p,rootScope:trace.scopeKey,reader:{policyAt(){throw Error('Forbidden');},policyAtPublic(o:PublicObservation){return {frequencies:o.actions.map(()=>1/o.actions.length),covered:false};}}}]);
const first=finitePopulationRound(g,trace,pops,1);assert.equal(first.search.evaluation.maximumRestrictedGap,0);close([first.original.gains[0]],[1]);assert.equal(first.decomposition[0].outsideGap,1);
const expanded=pops.map((cs,p)=>[...cs,first.responses[p]]),second=finitePopulationRound(g,trace,expanded,1);
assert.equal(second.tensorProfiles,4);close(second.original.gains,[0,0]);assert.equal(second.original.responses[0].rows.length,1);
checks.push({kind:'mechanical-response-insertion-rejects-singleton-false-positive',first:{restricted:first.search.evaluation.restrictedGaps,outside:first.decomposition.map(d=>d.outsideGap),full:first.original.gains},second:{profiles:second.tensorProfiles,mixtures:second.search.mixtures,full:second.original.gains},qualityGrade:null});
const paths=['scripts/solver-accuracy-policy-population/finite-population.ts','scripts/solver-accuracy-policy-population/check-finite-population-v3.ts','scripts/solver-accuracy-policy-population/finite-population-v3.ts'];
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Mechanical tensor and response-insertion controls on exposed finite examples only. The trap has known elementary answers and cannot grade the candidate. Broad/fresh finite acceptance, iterative capacity behavior and five-second performance remain untested.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,tensorChecks,trap:{before:first.original.gains,after:second.original.gains}}));

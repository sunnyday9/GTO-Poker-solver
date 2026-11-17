import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import type {PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {finitePopulationRoundV2} from './finite-population-v2';
import {finitePopulationRoundV3} from './finite-population-v3';
import {finiteBudgetContext} from './finite-budget';
const out=resolve(process.argv[2]),legacy=process.argv[3]==='legacy';assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const f:Fixture={id:'mechanical-response-packaging-budget',stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:[[{cards:['Kc','Kd'],weight:1}],[{cards:['Ac','Ad'],weight:1}]],objective:'chip-ev',payouts:[],bettingRules:'contestable-increment-v2'};
const descriptor=Object.getOwnPropertyDescriptor(performance,'now'),stringify=JSON.stringify;let clock=0,packaged=0;
Object.defineProperty(performance,'now',{value:()=>clock,configurable:true});
try {
 const context=finiteBudgetContext(f,100),pops=f.stacks.map((_,p)=>[{id:`u${p}`,player:p,rootScope:context.trace.scopeKey,reader:{policyAt(){throw Error('Forbidden');},policyAtPublic(o:PublicObservation){return {frequencies:o.actions.map(()=>1/o.actions.length),covered:false};}}}]);
 JSON.stringify=function(value:any,replacer?:any,space?:any){const result=stringify(value,replacer,space);if(Array.isArray(value)&&value[0]?.frequencies&&value[0]?.own){packaged++;clock=101;}return result;};
 const round=legacy?finitePopulationRoundV2:finitePopulationRoundV3;
 assert.throws(()=>round(context.game,context.trace,pops,1,{deadline:100}),/deadline/);
 assert.equal(packaged,1);
 JSON.stringify=stringify;clock=0;const result=finitePopulationRoundV3(context.game,context.trace,pops,1,{deadline:100});assert.ok(result.original.gains.every(Number.isFinite));
 const paths=['scripts/solver-accuracy-policy-population/finite-population-v2.ts','scripts/solver-accuracy-policy-population/finite-population-v3.ts','scripts/solver-accuracy-policy-population/check-response-packaging.ts'];
 writeFileSync(join(out,'report.json'),stringify({status:'passed',legacy,responsePackagingOverrunRejected:true,laterLookupUnchanged:true,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),boundary:'Deterministic injected clock at actual response serialization seam. Cooperative final acceptance guard; no synchronous preemption or cold latency claim.'},null,2));console.log(stringify({status:'passed',legacy,responsePackagingOverrunRejected:true}));
} finally {JSON.stringify=stringify;if(descriptor)Object.defineProperty(performance,'now',descriptor);else Reflect.deleteProperty(performance,'now');}

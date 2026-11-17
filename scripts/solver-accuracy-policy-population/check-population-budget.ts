import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import type {PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {FiniteRiverResponses} from './finite-responses';
import {finiteTrace} from './finite-poker-adapter';
import {finitePopulationRound} from './finite-population';
import {finitePopulationRoundV2} from './finite-population-v2';
import {finiteBudgetContext} from './finite-budget';
const out=resolve(process.argv[2]),legacy=process.argv[3]==='legacy';assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const f:Fixture={id:'mechanical-population-budget',stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:[[{cards:['Kc','Kd'],weight:1}],[{cards:['Ac','Ad'],weight:1}]],objective:'chip-ev',payouts:[],bettingRules:'contestable-increment-v2'};
const original=Object.getOwnPropertyDescriptor(performance,'now');let clock=0,callbacks=0,expire=false;Object.defineProperty(performance,'now',{value:()=>clock,configurable:true});
try{
 const game=new FiniteRiverResponses(f),trace=finiteTrace(f);
 const pops=f.stacks.map((_,p)=>[{id:`u${p}`,player:p,rootScope:trace.scopeKey,reader:{policyAt(){throw Error('Forbidden');},policyAtPublic(o:PublicObservation){callbacks++;if(expire)clock=101;return {frequencies:o.actions.map(()=>1/o.actions.length),covered:false};}}}]);
 // Old round accepts an outer finite deadline with unbounded inner oracle /
 // trace deadlines. Preserve an actual red assertion on that configuration.
 const round=legacy?finitePopulationRound:finitePopulationRoundV2;
 assert.throws(()=>round(game,trace,pops,1,{deadline:100}),/oracle\/trace deadlines/);
 assert.equal(callbacks,0);
 const context=finiteBudgetContext(f,100);assert.equal(context.game.limits.deadline,100);assert.equal(context.trace.limits.deadline,100);
 const boundedPops=pops.map(cs=>cs.map(c=>({...c,rootScope:context.trace.scopeKey})));
 const result=finitePopulationRoundV2(context.game,context.trace,boundedPops,1,{deadline:100});assert.ok(result.original.gains.every(Number.isFinite));
 expire=true;clock=0;assert.throws(()=>finitePopulationRoundV2(context.game,context.trace,boundedPops,1,{deadline:100}),/deadline/);
 const paths=['scripts/solver-accuracy-policy-population/finite-population.ts','scripts/solver-accuracy-policy-population/finite-population-v2.ts','scripts/solver-accuracy-policy-population/finite-budget.ts','scripts/solver-accuracy-policy-population/check-population-budget.ts'];
 writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',legacy,unboundedInnerBudgetsRejectedBeforeCallbacks:true,sharedAbsoluteDeadline:100,callbackOverrunRejected:true,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),boundary:'Injected-clock resource contract checks only; synchronous preemption and actual cold latency remain external.'},null,2));console.log(JSON.stringify({status:'passed',legacy,sharedAbsoluteDeadline:100}));
}finally{if(original)Object.defineProperty(performance,'now',original);else Reflect.deleteProperty(performance,'now');}

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {Deal,HoldemState,CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {PublicOwnTrace} from './public-trace';
import {IndependentPolicyReader} from './mixture-reader';
import {IndependentPolicyReaderV2} from './mixture-reader-v2';
const out=resolve(process.argv[2]),legacy=process.argv[3]==='legacy';assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const original=Object.getOwnPropertyDescriptor(performance,'now');let clock=0;
Object.defineProperty(performance,'now',{value:()=>clock,configurable:true});
try {
 const s=HoldemState.initial({stacks:[20,20],button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null,bettingRules:CURRENT_BETTING_RULES},new Deal([[0,1],[2,3]],[40,41,42,43,44],false));
 const trace=new PublicOwnTrace(s.config,s.data,[],{deadline:100});let expire=true,callbacks=0;
 const pops=s.config.stacks.map((_,p)=>({weights:[.5,.5],components:[0,1].map(k=>({id:`${p}:${k}`,player:p,rootScope:trace.scopeKey,reader:{policyAt(){throw Error('Forbidden');},policyAtPublic(o:{actions:readonly string[]}){callbacks++;if(expire)clock=101;return {frequencies:o.actions.map(()=>1/o.actions.length),covered:false};}}}))}));
 const Reader=legacy?IndependentPolicyReader:IndependentPolicyReaderV2,reader=new Reader(trace,pops),o={player:s.player,own:s.deal.holes[s.player],board:[],history:s.data.history,actions:s.actions(),betting:s.data};
 // This assertion deliberately runs red against the preserved old source.
 assert.throws(()=>reader.policyAtPublic(o),/deadline/);
 assert.equal(callbacks,1);clock=0;expire=false;
 const result=reader.policyAtPublic(o);assert.ok(result.frequencies.every(p=>p===1/o.actions.length));
 const paths=['scripts/solver-accuracy-policy-population/mixture-reader.ts','scripts/solver-accuracy-policy-population/mixture-reader-v2.ts','scripts/solver-accuracy-policy-population/check-mixture-deadline.ts'];
 writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',legacy,callbackDeadlineRejected:true,postFailureLookupUnchanged:true,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),boundary:'Deterministic injected-clock cooperative deadline control; synchronous callbacks cannot be preempted. No poker quality claim.'},null,2));
 console.log(JSON.stringify({status:'passed',legacy,callbackDeadlineRejected:true}));
} finally {if(original)Object.defineProperty(performance,'now',original);else Reflect.deleteProperty(performance,'now');}

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {root,legal,child,settlement,evaluateRiver} from '../solver-accuracy-root-index/reference-repair';
import type {Fixture,State,Hand} from '../solver-accuracy-root-index/reference-repair';
import {FiniteRiverResponses,responseKey} from './finite-responses';
import type {FinitePolicy} from './finite-responses';
import {FiniteResponseReader,finiteTrace,referenceObservation} from './finite-poker-adapter';
import {IndependentPolicyReaderV2 as IndependentPolicyReader} from './mixture-reader-v2';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const checks:unknown[]=[],close=(a:readonly number[],b:readonly number[])=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-10,`${v} != ${b[i]}`));};
const fixture=(n:number,objective:'chip-ev'|'icm'='chip-ev'):Fixture=>({id:`mechanical-br-${n}-${objective}`,stacks:Array(n).fill(4),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:Array.from({length:n},(_,p)=>[{cards:[['Ac','Kc','Qc','Tc'][p],['Ad','Kd','Qd','Td'][p]],weight:1},{cards:[['Ah','Kh','Qh','Th'][p],['As','Ks','Qs','Ts'][p]],weight:p+2}]),objective,payouts:objective==='icm'?Array.from({length:n},(_,p)=>n-p):[],bettingRules:'contestable-increment-v2'});
const stochastic:FinitePolicy=(s,h,a)=>{const offset=h.cards[0].charCodeAt(0)+s.history.length;const raw=a.map((_,i)=>1+(offset+i)%3),sum=raw.reduce((x,y)=>x+y,0);return raw.map(v=>v/sum);};
const comparisons:unknown[]=[];
for(const n of [2,3,4])for(const objective of ['chip-ev','icm'] as const){
 const f=fixture(n,objective),game=new FiniteRiverResponses(f),result=game.evaluate(stochastic),old=evaluateRiver(f,(s,h,a)=>[...stochastic(s,h,a)]);
 close(result.values,old.value);close(result.bestResponse,old.bestResponse);assert.equal(result.worlds,old.worlds);assert.equal(result.nodes,old.nodes);
 const trace=finiteTrace(f);
 // Evaluate every extracted response afresh, with opponents unchanged. Tables
 // must reproduce their oracle BR value through the actual public-only reader.
 for(let p=0;p<n;p++){
  const reader=new FiniteResponseReader(trace,p,result.responses[p].rows);
  const trial=evaluateRiver(f,(s,h,a)=>s.actor===p?reader.policyAtPublic(referenceObservation(f,s,h,a)).frequencies:[...stochastic(s,h,a)]);
  close([trial.value[p]],[result.bestResponse[p]]);
 }
 comparisons.push({players:n,objective,nodes:result.nodes,worlds:result.worlds,gains:result.gains,responseRows:result.responses.map(r=>r.rows.length)});
}
checks.push({kind:'independent-existing-oracle-and-extracted-response-replay',comparisons});

// Exhaustively enumerate every deterministic target policy in a small actual
// river game. This evaluator performs only forward payoff summation, with no
// counterfactual reach or per-world response maximization.
const f=fixture(2);f.stacks=[3,3];const game=new FiniteRiverResponses(f),evaluated=game.evaluate(stochastic);
function forward(policy:FinitePolicy,target:number,holes:string[][]){
 const walk=(s:State):number=>{if(s.actor<0)return settlement(f,s,holes)[target]-f.stacks[target];const a=legal(f,s),p=policy(s,{cards:holes[s.actor],weight:1},a);return a.reduce((sum,action,i)=>sum+p[i]*walk(child(f,s,action)),0);};return walk(root(f));
}
const worlds:{holes:string[][];mass:number}[]=[];let total=0;
for(const h0 of f.ranges[0])for(const h1 of f.ranges[1]){const mass=h0.weight*h1.weight;total+=mass;worlds.push({holes:[h0.cards,h1.cards],mass});}worlds.forEach(w=>w.mass/=total);
const brute:unknown[]=[];
for(let target=0;target<2;target++){
 const rows=evaluated.responses[target].rows,choices=rows.reduce((v,r)=>v*r.actions.length,1);assert.ok(choices<100000);let best=-Infinity;
 for(let code=0;code<choices;code++){
  let left=code;const selected=new Map<string,string>();for(const r of rows){selected.set(responseKey(r.history,r.own),r.actions[left%r.actions.length]);left=Math.floor(left/r.actions.length);}
  const policy:FinitePolicy=(s,h,a)=>s.actor!==target?stochastic(s,h,a):a.map(x=>Number(x===selected.get(responseKey(s.history,h.cards))));
  const value=worlds.reduce((sum,w)=>sum+w.mass*forward(policy,target,w.holes),0);best=Math.max(best,value);
 }
 close([best],[evaluated.bestResponse[target]]);brute.push({target,completePolicies:choices,best,extracted:evaluated.bestResponse[target]});
}
checks.push({kind:'complete-policy-brute-force-response',brute});

// A minimal real-poker hidden-world trap: hero KK faces a river all-in by AA
// or QQ. A legal response uses one action for KK across both hidden holdings.
// A clairvoyant responder folds against AA and calls against QQ, overvaluing BR.
const trap:Fixture={...fixture(2),id:'mechanical-hidden-world-trap',stacks:[3,3],prefix:['call','check','check','check','check','check','r:1'],ranges:[[{cards:['Kc','Kd'],weight:1}],[{cards:['Ac','Ad'],weight:1},{cards:['Qc','Qd'],weight:1}]]};
const trapped=new FiniteRiverResponses(trap),t=trapped.evaluate((_s,_h,a)=>a.map(()=>1/a.length));
assert.equal(t.responses[0].rows.length,1);assert.deepEqual(t.responses[0].rows[0].frequencies,[0,1]);close([t.values[0],t.bestResponse[0]],[-1,0]);
const clairvoyant=.5*(-2)+.5*3;assert.ok(clairvoyant>t.bestResponse[0]);
checks.push({kind:'hidden-world-nonclairvoyant-response',baseline:t.values[0],bestResponse:t.bestResponse[0],clairvoyant,informationRows:t.responses[0].rows.length});

// The same oracle can consume independent hidden-component mixtures; replay
// each BR against the frozen mixture, not against a publicly revealed index.
const mf=fixture(3),mt=finiteTrace(mf);
const pops=mf.stacks.map((_,p)=>({weights:[.4,.6],components:[0,1].map(k=>({id:`${p}:${k}`,player:p,rootScope:mt.scopeKey,reader:{policyAt(){throw Error('Private lookup');},policyAtPublic(o:ReturnType<typeof referenceObservation>){const passive=o.actions.includes('check')?'check':'call',desired=k===0?passive:o.actions[o.actions.length-1];return {frequencies:o.actions.map(a=>Number(a===desired)),covered:false};}}}))}));
const mixture=new IndependentPolicyReader(mt,pops),mg=new FiniteRiverResponses(mf),mixPolicy:FinitePolicy=(s,h,a)=>mixture.policyAtPublic(referenceObservation(mf,s,h,a)).frequencies,mr=mg.evaluate(mixPolicy);
for(let p=0;p<3;p++){const br=new FiniteResponseReader(mt,p,mr.responses[p].rows),trial=mg.evaluate((s,h,a)=>s.actor===p?br.policyAtPublic(referenceObservation(mf,s,h,a)).frequencies:mixPolicy(s,h,a));close([trial.values[p]],[mr.bestResponse[p]]);}
checks.push({kind:'hidden-component-mixture-best-response-replay',values:mr.values,bestResponse:mr.bestResponse,gains:mr.gains});

// Explicit resource/shape stops; zero-prior hands cannot be silently omitted.
assert.throws(()=>new FiniteRiverResponses(f,{maximumWorlds:1}),/world capacity/);
assert.throws(()=>new FiniteRiverResponses(f,{maximumDealAttempts:1}),/deal-attempt/);
assert.throws(()=>new FiniteRiverResponses(f,{maximumNodes:1}),/capacity/);
assert.throws(()=>new FiniteRiverResponses(f,{maximumPolicyRows:1}),/policy-row/);
assert.throws(()=>new FiniteRiverResponses(f,{deadline:0}),/deadline/);
assert.throws(()=>game.evaluate((_s,_h,a)=>a.map(()=>2)),/policy row/);
const duplicate=structuredClone(f);duplicate.ranges[0].push(structuredClone(duplicate.ranges[0][0]));assert.throws(()=>new FiniteRiverResponses(duplicate),/duplicate/);
const mutable=structuredClone(f),copied=new FiniteRiverResponses(mutable);mutable.stacks[0]=100;close(copied.evaluate(stochastic).values,evaluated.values);
checks.push({kind:'resource-shape-policy-and-immutable-input-controls'});
const paths=['scripts/solver-accuracy-policy-population/finite-responses.ts','scripts/solver-accuracy-policy-population/finite-poker-adapter.ts','scripts/solver-accuracy-policy-population/check-finite-responses-v2.ts','scripts/solver-accuracy-policy-population/mixture-reader-v2.ts'];
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Mechanical response extraction/realization qualification on exposed tiny river fixtures. Not a candidate-quality or fresh acceptance matrix, numerical interval proof, unrestricted-game bound or broad/practice qualification.'},null,2));
console.log(JSON.stringify({status:'passed',checks:checks.length,comparisons,brute,trap:{value:t.values[0],response:t.bestResponse[0],clairvoyant}}));

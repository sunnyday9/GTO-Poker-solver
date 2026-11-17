import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {CURRENT_BETTING_RULES, Deal, HoldemState} from '../../src/solver/holdem';
import type {HoldemConfig} from '../../src/solver/holdem';
import type {PolicyReader, PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {PublicOwnTrace} from './public-trace';
import {IndependentPolicyReaderV2 as IndependentPolicyReader} from './mixture-reader-v2';

const out = resolve(process.argv[2]); assert.ok(!existsSync(out)); mkdirSync(out,{recursive:true});
const checks: unknown[] = [];
const config = (n:number,stack=20):HoldemConfig => ({stacks:Array(n).fill(stack),button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null,bettingRules:CURRENT_BETTING_RULES});
const deal = (n:number,offset=0) => new Deal(Array.from({length:n},(_,p)=>[2*p+offset,2*p+1+offset]),[40,41,42,43,44],false);
const observe = (s:HoldemState):PublicObservation => ({player:s.player,own:s.deal.holes[s.player],board:s.deal.visibleBoard(s.data.street),history:s.data.history,actions:s.actions(),betting:s.data});
const passive = (s:HoldemState) => s.actions().includes('check')?'check':'call';
const near = (a:readonly number[],b:readonly number[]) => {assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-11,`${v} != ${b[i]}`));};
function populations(trace:PublicOwnTrace, f:(o:PublicObservation,k:number)=>number[]) {
 return trace.config.stacks.map((_,p)=>({weights:[.3,.7],components:[0,1].map(k=>({id:`p${p}c${k}`,player:p,rootScope:trace.scopeKey,reader:{policyAt(){throw Error('Private call prohibited');},policyAtPublic(o){assert.equal(o.player,p);return {frequencies:f(o,k),covered:false};}} satisfies PolicyReader}))}));
}

// Actual Holdem transitions at every street and player count. Compare every
// reconstructed earlier own decision with the independently retained path.
let observations=0, ownDecisions=0;
for(let n=2;n<=9;n++) {
 let s=HoldemState.initial(config(n),deal(n));
 const trace=new PublicOwnTrace(s.config,s.data,[]), past:{o:PublicObservation;action:string}[]=[];
 const streets=new Set<number>();
 while(s.player>=0) {
  const o=observe(s), got=trace.trace(o), expected=past.filter(e=>e.o.player===s.player);
  assert.equal(got.ownSteps.length,expected.length);
  got.ownSteps.forEach((e,i)=>{assert.equal(e.action,expected[i].action);assert.deepEqual(e.before,expected[i].o);assert.equal(e.outsideComponentMenu,false);});
  assert.deepEqual(got.current,o);
  streets.add(s.data.street);observations++;ownDecisions+=got.ownSteps.length;
  const action=passive(s);past.push({o,action});s=s.child(action);
 }
 assert.deepEqual([...streets],[0,1,2,3]);
}
checks.push({kind:'real-public-replay-all-streets-2-through-9-players',observations,ownDecisions});

const root=HoldemState.initial(config(3,300),deal(3)), trace=new PublicOwnTrace(root.config,root.data,[]);
// Three legal raises, including two re-raises and a noncanonical-menu amount.
const first=root.child('r:125'), second=first.child('r:248'), third=second.child('r:300');
assert.equal(third.data.aggressions,3);
let returnToFirst=third;while(returnToFirst.player!==root.player&&returnToFirst.player>=0)returnToFirst=returnToFirst.child(passive(returnToFirst));
assert.equal(returnToFirst.player,root.player);
const off=trace.trace(observe(returnToFirst));assert.equal(off.ownSteps[0].action,'r:125');assert.equal(off.ownSteps[0].outsideComponentMenu,true);
const uniform=(o:PublicObservation)=>o.actions.map(()=>1/o.actions.length);
const mixed=new IndependentPolicyReader(trace,populations(trace,uniform));
const zero=mixed.explain(observe(returnToFirst));assert.equal(zero.zeroOwnReach,true);assert.equal(zero.offMenuOwnDecisions,1);near(zero.frequencies,uniform(observe(returnToFirst)));
// A declared root begins AFTER this public prefix: no component likelihood for
// pre-root actions, even when the prefix contains an off-menu raise.
const prefixed=new PublicOwnTrace(first.config,first.data,[]);
assert.equal(prefixed.trace(observe(returnToFirst)).ownSteps.filter(e=>e.action==='r:125').length,0);
checks.push({kind:'legal-off-menu-raises-and-reraises',history:third.data.history,zeroOwnReach:zero.zeroOwnReach,preRootExcluded:true});

// Opponents' actions affect public continuation, never component reach.
const opponentQuery=root.child('r:125');
const op=mixed.explain(observe(opponentQuery));assert.equal(op.ownDecisions,0);near(op.componentPosterior,[.3,.7]);
checks.push({kind:'opponent-off-menu-action-excluded-from-own-reach',posterior:op.componentPosterior});

// Input validation still runs on a warmed cache. No JSON NaN/null coercion.
const q=observe(first), bad=structuredClone(q);trace.trace(q);
bad.betting.lastActedAt[1]=NaN;assert.throws(()=>trace.trace(bad),/mismatch/);
assert.throws(()=>trace.trace({...q,player:2}),/mismatch/);
assert.throws(()=>trace.trace({...q,actions:[...q.actions].reverse()}),/mismatch/);
assert.throws(()=>trace.trace({...q,history:['1:r:125']}),/actor/);
assert.throws(()=>trace.trace({...q,history:['0:r:0125']}),/Noncanonical/);
const invalidRoot=structuredClone(root.data);invalidRoot.committed[0]++;
assert.throws(()=>new PublicOwnTrace(root.config,invalidRoot,[]),/standard-post/);
const inactive=HoldemState.initial(config(2),deal(2));let flop=inactive;while(flop.data.street===0)flop=flop.child(passive(flop));
assert.throws(()=>new PublicOwnTrace(flop.config,flop.data,[]),/board/);
assert.throws(()=>new PublicOwnTrace(root.config,root.data,[],{deadline:0}),/deadline/);
assert.throws(()=>new PublicOwnTrace(root.config,first.data,[],{maximumActions:0}),/capacity/);
const noReplay=new PublicOwnTrace(root.config,root.data,[],{maximumActions:0});assert.throws(()=>noReplay.trace(q),/capacity/);
const flopQ=observe(flop);
assert.throws(()=>new PublicOwnTrace(inactive.config,inactive.data,[]).trace({...flopQ,history:flopQ.history.filter(v=>v!=='/')}),/marker/);
checks.push({kind:'rejected-inconsistent-data-warm-cache-history-menu-time-capacity'});

// Cache keys store only public transitions. Own cards and visible board are
// reconstructed anew; arbitrary extra hidden properties are never forwarded.
const noCache=new PublicOwnTrace(root.config,root.data,[],{maximumCachedEdges:0});
const tinyCache=new PublicOwnTrace(root.config,root.data,[],{maximumCachedEdges:1});
const alternate=new Deal([[20,21],[22,23],[24,25]],[36,37,38,39,45],false);
let a=HoldemState.initial(root.config,root.deal),b=HoldemState.initial(root.config,alternate);
while(a.player>=0) {
 for(const s of [a,b]) {const o=observe(s);assert.deepEqual(trace.trace(o),noCache.trace(o));assert.deepEqual(trace.trace(o),tinyCache.trace(o));}
 a=a.child(passive(a));b=b.child(passive(b));
}
const hiddenAlternate=new Deal([[0,1],[30,31],[32,33]],[36,37,38,39,45],false),samePublic=HoldemState.initial(root.config,hiddenAlternate);
assert.deepEqual(trace.trace(observe(root)),trace.trace(observe(samePublic)));
let inspected=0;
const privateGuard=new IndependentPolicyReader(trace,populations(trace,(o)=>{
 assert.deepEqual(Object.keys(o).sort(),['actions','betting','board','history','own','player']);
 assert.deepEqual(Object.keys(o.betting).sort(),['actor','aggressions','committed','currentBet','folded','history','lastActedAt','lastFullRaise','pending','remaining','roundBets','street']);
 assert.ok(Object.isFrozen(o)&&Object.isFrozen(o.own)&&Object.isFrozen(o.betting)&&Object.isFrozen(o.betting.committed));
 inspected++;return uniform(o);
}));
const injected={...observe(first),deal:root.deal,opponents:[[30,31]],future:[36,37,38,39,45],betting:{...first.data,secret:'must strip'}};
privateGuard.policyAtPublic(injected);assert.ok(inspected>0);
const perm={...observe(flop),own:[...observe(flop).own].reverse(),board:[...observe(flop).board].reverse()};
const canonical=new PublicOwnTrace(inactive.config,inactive.data,[]);assert.deepEqual(canonical.trace(perm),canonical.trace(observe(flop)));
checks.push({kind:'hidden-information-whitelist-cache-reveal-and-card-permutation',inspected});

// Compare full terminal-history distributions: independent component identities
// selected once per hand versus the behavioral own-reach reader. Component
// policies themselves are stochastic; this also tests posterior likelihoods.
const realization:unknown[]=[];
for(const n of [2,3,4]) {
 const r=HoldemState.initial(config(n,8),deal(n));
 const t=new PublicOwnTrace(r.config,r.data,[]);
 const component=(o:PublicObservation,k:number)=>{
  const pass=o.actions.includes('check')?'check':'call';
  const raise=o.actions.filter(a=>a.startsWith('r:'))[0]??pass;
  const row=o.actions.map(()=>0);row[o.actions.indexOf(pass)]+=k===0?.8:.25;row[o.actions.indexOf(raise)]+=k===0?.2:.75;return row;
 };
 const pops=populations(t,component),reader=new IndependentPolicyReader(t,pops);
 const enumerate=(read:(s:HoldemState)=>readonly number[],initial=1,result=new Map<string,number>())=>{
  let nodes=0;
  const visit=(s:HoldemState,w:number)=>{assert.ok(++nodes<2000000);if(s.player<0){const key=s.data.history.join(';');result.set(key,(result.get(key)??0)+w);return;}const p=read(s);s.actions().forEach((a,i)=>{if(p[i]>0)visit(s.child(a),w*p[i]);});};visit(r,initial);return {result,nodes};
 };
 const explicit=new Map<string,number>();let explicitNodes=0;
 for(let code=0;code<2**n;code++){
  const choices=Array.from({length:n},(_,p)=>(code>>p)&1),weight=choices.reduce((w,k,p)=>w*pops[p].weights[k],1);
  explicitNodes+=enumerate(s=>component(observe(s),choices[s.player]),weight,explicit).nodes;
 }
 const behavioral=enumerate(s=>reader.policyAtPublic(observe(s)).frequencies);
 assert.equal(explicit.size,behavioral.result.size);
 let maxError=0;for(const [key,p] of explicit){const q=behavioral.result.get(key);assert.ok(q!==undefined);maxError=Math.max(maxError,Math.abs(p-q));assert.ok(Math.abs(p-q)<1e-11);}
 near([[...explicit.values()].reduce((s,v)=>s+v,0)],[1]);
 const naive=enumerate(s=>{const rows=[0,1].map(k=>component(observe(s),k));return s.actions().map((_,j)=>.3*rows[0][j]+.7*rows[1][j]);});
 const naiveTV=[...explicit].reduce((sum,[key,p])=>sum+Math.abs(p-(naive.result.get(key)??0)),0)/2;
 assert.ok(naiveTV>.001);
 realization.push({players:n,profiles:2**n,terminalHistories:explicit.size,explicitNodes,behavioralNodes:behavioral.nodes,maxError,naiveResamplingTV:naiveTV});
}
checks.push({kind:'complete-all-street-stochastic-realization-equivalence',realization});

// Scope/role bindings and distribution validation are mandatory even for
// zero-prior components; constructor inputs are copied, not borrowed.
const pops=populations(trace,uniform),immutable=new IndependentPolicyReader(trace,pops),before=immutable.explain(observe(root));
pops[0].weights[0]=1;pops[0].weights[1]=0;pops[0].components[0].rootScope='changed';near(immutable.explain(observe(root)).componentPosterior,before.componentPosterior);
assert.throws(()=>new IndependentPolicyReader(trace,pops),/binding/);
const badPops=populations(trace,uniform);badPops[1].components[0].player=0;assert.throws(()=>new IndependentPolicyReader(trace,badPops),/binding/);
const invalid=new IndependentPolicyReader(trace,populations(trace,o=>o.actions.map(()=>2)));assert.throws(()=>invalid.policyAtPublic(observe(root)),/alignment/);
assert.throws(()=>immutable.policyAt(),/complete/);
const c=config(3,300),mutableRoot=structuredClone(root.data),copied=new PublicOwnTrace(c,mutableRoot,[]);mutableRoot.currentBet=100;assert.deepEqual(copied.trace(observe(root)),trace.trace(observe(root)));
checks.push({kind:'input-copy-component-binding-and-policy-validation'});

const paths=['scripts/solver-accuracy-policy-population/public-trace.ts','scripts/solver-accuracy-policy-population/mixture-reader.ts','scripts/solver-accuracy-policy-population/check-poker-mixture-v2.ts','scripts/solver-accuracy-policy-population/mixture-reader-v2.ts'];
const hashes=Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:hashes,pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Mechanics and realization equivalence on fixed deals only; no best-response quality, hidden-component response extraction, fresh acceptance matrix, latency or production qualification.'},null,2));
console.log(JSON.stringify({status:'passed',checks:checks.length,observations,realization}));

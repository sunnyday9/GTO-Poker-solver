import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {Random} from '../../src/solver/game';
import {card} from '../../src/solver/cards';
import {compileFixture,enumerateWorlds} from '../solver-accuracy-continuations/finite-training';
import type {Fixture} from '../solver-accuracy-rules-replay/reference';
import {PublicJointSampler} from './sampler';
import {BaselineProfile} from './profile';
import {BaselineDeadline} from './operator';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite baseline profile controls');mkdirSync(out,{recursive:true});
const fixtures:Fixture[]=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8'));
const broad=old.filter((c:any)=>!c.fixture).map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)})),positions=[...fixtures.filter(f=>f.stacks.length>2).map(f=>({id:f.id,compiled:compileFixture(f)})),...broad];
const samplerControls=[],chanceControls=[],profileControls=[];
// Check live production sample implementation and RNG rather than relying on
// a remembered description of its proposal. Private reflection is test-only.
for(const c of positions){
 const seed=6217,prod=new GeneralSolver(c.compiled.model,c.compiled.priors,{seed,maxMs:120000,maxUpdates:10000}),sampler=new PublicJointSampler(c.compiled.priors,c.compiled.model.board,c.compiled.model.actor,new Random(seed^0x6a09e667)),sample=Reflect.get(prod,'sample') as (i:number)=>any;
 for(let i=0;i<32;i++){
  const index=i%sampler.ranges[sampler.rootActor].length,a=sample.call(prod,index),b=sampler.sample(index);assert.equal(a===null,b===null);
  if(a&&b){assert.deepEqual(b.deal.holes,a.state.state.deal.holes);assert.deepEqual(b.deal.board,a.state.state.deal.board);assert.equal(b.importance,a.importance);}
  assert.equal(sampler.rng.state,Reflect.get(prod,'rng').state);
 }samplerControls.push({id:c.id,draws:32,bitwiseEqual:true});
}
// Independently enumerate proposal intervals in the river: weighted proposal
// mass times importance equals the product prior mass of every joint world.
for(const f of fixtures){
 const c=compileFixture(f),root=c.model.actor,sampler=new PublicJointSampler(c.priors,c.model.board,root,new Random(1)),ranges=c.priors.map(r=>{const sum=r.reduce((s,h)=>s+h.weight,0);return r.map(h=>({cards:h.cards,weight:h.weight/sum}));}),order=ranges.flatMap((_,p)=>p===root?[]:[p]),board=f.board.map(card),massByWorld=new Map<string,number>();let proposalMass=0,zero=0;
 const worldKey=(holes:readonly (readonly number[])[])=>JSON.stringify(holes.map(h=>[...h].sort((a,b)=>a-b)));
 for(let index=0;index<ranges[root].length;index++){
  const initial=ranges[root][index];
  const walk=(j:number,used:Set<number>,holes:number[][],tape:number[],probability:number)=>{
   if(j===order.length){let cursor=0;sampler.rng.next=()=>tape[cursor++];const s=sampler.sample(index);assert.ok(s);assert.equal(cursor,tape.length);assert.equal(worldKey(s.deal.holes),worldKey(holes));const key=worldKey(holes);massByWorld.set(key,(massByWorld.get(key)??0)+probability*s.importance);proposalMass+=probability;return;}
   const p=order[j],available=ranges[p].filter(h=>h.cards.every(c=>!used.has(c))),mass=available.reduce((s,h)=>s+h.weight,0);
   if(!mass){let cursor=0;sampler.rng.next=()=>tape[cursor++];assert.equal(sampler.sample(index),null);proposalMass+=probability;zero++;return;}
   let cumulative=0;for(const h of available){const u=(cumulative+h.weight/2)/mass;cumulative+=h.weight;const next=[...holes];next[p]=h.cards;walk(j+1,new Set([...used,...h.cards]),next,[...tape,u],probability*h.weight/mass);}
  };
  const holes=ranges.map(()=>[] as number[]);holes[root]=initial.cards;walk(0,new Set([...board,...initial.cards]),holes,[],1/ranges[root].length);
 }
 let error=0,Z=0;for(const w of enumerateWorlds(f)){
  const product=w.deal.holes.reduce((v,h,p)=>v*ranges[p].find(r=>JSON.stringify([...r.cards].sort((a,b)=>a-b))===JSON.stringify([...h].sort((a,b)=>a-b)))!.weight,1);Z+=product;error=Math.max(error,Math.abs((massByWorld.get(worldKey(w.deal.holes))??0)-product));
 }assert.ok(error<1e-13);assert.ok(Math.abs(proposalMass-1)<1e-13);chanceControls.push({id:f.id,worlds:massByWorld.size,proposalMass,compatibilityMass:Z,zeroBranches:zero,maxError:error});
}
for(const c of [positions[1],...broad])for(const mode of ['none','public','own'] as const)for(const traversal of ['external','outcome'] as const){
 const run=(cache:number)=>{const p=new BaselineProfile(c.compiled,mode,{seed:519,maxMs:120000,maxUpdates:64,traversal,publicCacheNodes:cache,maxPredictions:64,predictionClip:2});while(p.step()){}return p;},a=run(8192),b=run(0);assert.equal(a.phase,'update-budget');assert.deepEqual(a.checkpoint(),b.checkpoint());assert.deepEqual(a.rootPolicies(),b.rootPolicies());assert.ok(a.table.rows.size<=64);assert.ok([...a.table.rows.values()].every(r=>r.values.every(v=>Math.abs(v)<=2)));profileControls.push({id:c.id,mode,traversal,attempts:64,cacheBitwiseEqual:true,predictionRows:a.table.rows.size});
}
const icm=compileFixture(fixtures[2]),bad={...icm,valuation:{...icm.valuation!,returns:()=>{throw new BaselineDeadline('Injected after traversal reaches terminal');}}},atomic=new BaselineProfile(bad,'own',{seed:71,maxMs:120000,maxUpdates:64,traversal:'outcome'}),before=atomic.checkpoint();assert.equal(atomic.step(),false);assert.equal(atomic.phase,'time-budget');assert.deepEqual(atomic.checkpoint(),before);
const limited=new BaselineProfile(icm,'public',{seed:71,maxMs:120000,maxUpdates:64,maxInformationSets:1,traversal:'external'}),prior=limited.checkpoint();assert.equal(limited.step(),false);assert.equal(limited.phase,'resource-limit');assert.deepEqual(limited.checkpoint(),prior);
// Root support wholly blocked on a draw is a counted zero attempt with no
// regret update, prediction learning or hidden re-sampling.
const impossible={...icm,priors:icm.priors.map(()=>[{cards:[card('As'),card('Ad')],weight:1}])},zero=new BaselineProfile(impossible,'public',{maxMs:120000,maxUpdates:3});while(zero.step()){}assert.equal(zero.zeroSupport,3);assert.equal(zero.trainer.nodes.size,0);assert.equal(zero.table.rows.size,0);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',samplerControls,chanceControls,profileControls,atomicProfileAborts:2,zeroDrawClock:true,boundary:'Live production proposal/RNG equivalence, independent finite chance-mass enumeration, fixed64attempt cache/clipping controls and profile rollback. No convergence, broad quality or worker integration claim.'},null,2));

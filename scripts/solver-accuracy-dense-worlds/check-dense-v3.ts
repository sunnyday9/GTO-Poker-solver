import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {DenseWorldCfrV3 as DenseWorldCfr} from './dense-v3';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {HoldemState,Deal} from '../../src/solver/holdem';
import {card,cardText} from '../../src/solver/cards';
import {compileGeneralPosition} from '../../src/solver/general-position';
import type {GameState} from '../../src/solver/game';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import {responseKey} from '../solver-accuracy-policy-population/finite-responses';
import {FiniteRiverResponses} from '../solver-accuracy-policy-population/finite-responses';
import {referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const checks:unknown[]=[],close=(a:readonly number[],b:readonly number[],tol=1e-9)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<=tol*Math.max(1,Math.abs(v),Math.abs(b[i])),`${i}: ${v} != ${b[i]}`));};
const fixture=(n:number,objective:'chip-ev'|'icm'='chip-ev'):Fixture=>({id:`mechanical-dense-${n}-${objective}`,stacks:Array(n).fill(4),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:Array.from({length:n},(_,p)=>[{cards:[['A','K','Q','T','7','6','4','3','2'][p]+'d',['A','K','Q','T','7','6','4','3','2'][p]+'h'],weight:1},...(n<=4?[{cards:[['A','K','Q','T'][p]+'c',['A','K','Q','T'][p]+'s'],weight:p+2}]:[])]),objective,payouts:objective==='icm'?Array.from({length:n},(_,p)=>n-p):[],bettingRules:'contestable-increment-v2'});
const comparisons:unknown[]=[];
for(const n of [2,3,4,6,9])for(const objective of (n<=4?['chip-ev','icm']:['chip-ev'])as('chip-ev'|'icm')[]){
 const f=fixture(n,objective),dense=new DenseWorldCfr(f),compiled=compileGeneralPosition({street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight/10).join(' ')),objective:f.objective,payouts:f.payouts,bettingRules:f.bettingRules}),rows=dense.rowDescriptions(),worlds=dense.worldDescriptions();
 const passes=n<=4?5:2;
 for(let pass=0;pass<passes;pass++){
  const before=dense.numeric(),dr=before.regrets.map(()=>0),ds=before.sums.map(()=>0);
  // Every world starts from an independent clone of the SAME prepass profile.
  // The comparator uses production Holdem settlement + recursive CFR operator.
  for(const world of worlds){
   const trainer=new OutcomeCfr(7,1000000);
   rows.forEach(row=>trainer.nodes.set(responseKey(row.history,row.own),{actions:[...row.actions],regrets:before.regrets.slice(row.offset,row.offset+row.actions.length),sums:before.sums.slice(row.offset,row.offset+row.actions.length),visits:0}));
   const deal=new Deal(world.holes.map(h=>h.map(card)),f.board.map(card),false);
   const wrap=(s:HoldemState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>responseKey(s.data.history,s.deal.holes[s.player].map(cardText)),child:a=>wrap(s.child(a)),returns:()=>compiled.valuation?compiled.valuation.returns(s):s.returns()});
   chanceCfrIteration(trainer,wrap(new HoldemState(compiled.model.config,deal,structuredClone(compiled.model.data))),n,world.mass,200000,pass+1);
   rows.forEach(row=>{const node=trainer.nodes.get(responseKey(row.history,row.own))!;row.actions.forEach((_,a)=>{dr[row.offset+a]+=node.regrets[a]-before.regrets[row.offset+a];ds[row.offset+a]+=node.sums[a]-before.sums[row.offset+a];});});
  }
  dense.iterate();const after=dense.numeric();close(after.regrets,before.regrets.map((v,a)=>v+dr[a]));close(after.sums,before.sums.map((v,a)=>v+ds[a]));assert.equal(after.passes,pass+1);
 }
 const before=dense.fingerprint(),reader=dense.reader(),evalGame=new FiniteRiverResponses(f),evaluation=evalGame.evaluate((s,h,a)=>reader.policyAtPublic(referenceObservation(f,s,h,a)).frequencies);assert.equal(dense.fingerprint(),before);assert.equal(evaluation.worlds,dense.dimensions.worlds);assert.equal(evaluation.nodes,dense.dimensions.nodes);
 comparisons.push({players:n,objective,passes,dimensions:dense.dimensions,setup:dense.setupStats,completeOracleLookup:true});
}
checks.push({kind:'frozen-policy-per-world-production-operator-sum',comparisons});

// Blocker-weighted marginals (AX,AY,BY masses2/11,6/11,3/11). Averaging must
// retain compatible chance mass, rather than original hand prior or row counts.
const collision=fixture(2);collision.ranges=[[{cards:['As','Ad'],weight:2},{cards:['Ks','Kd'],weight:1}],[{cards:['Ks','Kh'],weight:1},{cards:['Qc','Qd'],weight:3}]];
const blocked=new DenseWorldCfr(collision);close(blocked.worldDescriptions().map(w=>w.mass),[2/11,6/11,3/11]);blocked.iterate();const state=blocked.numeric();
const all=blocked.rowDescriptions(),candidate=all.filter(r=>r.player===0&&r.history.at(-1)==='1:check').sort((a,b)=>a.history.length-b.history.length)[0],atRoot=all.filter(r=>r.player===0&&JSON.stringify(r.history)===JSON.stringify(candidate.history));assert.equal(atRoot.length,2);
const marginal=atRoot.map(r=>state.sums.slice(r.offset,r.offset+r.actions.length).reduce((s,v)=>s+v,0));close(marginal,[8/11,3/11]);checks.push({kind:'blocker-weighted-own-marginals',masses:blocked.worldDescriptions().map(w=>w.mass),marginal});

// Utility cache is fixture-bound and value preserving for chips and ICM.
for(const objective of ['chip-ev','icm']as const){const f=fixture(3,objective),cached=new DenseWorldCfr(f),uncached=new DenseWorldCfr(f,{maximumUtilityCache:0}),tiny=new DenseWorldCfr(f,{maximumUtilityCache:1});for(let k=0;k<3;k++){cached.iterate();uncached.iterate();tiny.iterate();}assert.deepEqual(cached.numeric(),uncached.numeric());assert.deepEqual(cached.numeric(),tiny.numeric());assert.ok(cached.setupStats.utilityCacheHits>0);checks.push({kind:'utility-cache-equality',objective,cached:cached.setupStats,uncached:uncached.setupStats});}

const d=new DenseWorldCfr(fixture(3)),fp=d.fingerprint();assert.throws(()=>d.iterate(0),/deadline/);assert.equal(d.fingerprint(),fp);
// Injected clock expiry after multiple internal phase polls must leave every
// numeric row and the pass clock unchanged, despite dirty scratch arrays.
const original=Object.getOwnPropertyDescriptor(performance,'now');let calls=0;
Object.defineProperty(performance,'now',{value:()=>++calls<5?0:100,configurable:true});
try{assert.throws(()=>d.iterate(50),/deadline/);assert.equal(d.fingerprint(),fp);}finally{if(original)Object.defineProperty(performance,'now',original);else Reflect.deleteProperty(performance,'now');}
d.iterate();assert.equal(d.passes,1);
assert.throws(()=>new DenseWorldCfr(fixture(3),{maximumWorlds:1}),/capacity/);assert.throws(()=>new DenseWorldCfr(fixture(3),{maximumCells:1}),/capacity/);assert.throws(()=>new DenseWorldCfr(fixture(3),{maximumActionCells:1}),/capacity/);assert.throws(()=>new DenseWorldCfr(fixture(3),{maximumDealAttempts:1}),/capacity/);assert.throws(()=>new DenseWorldCfr(fixture(3),{deadline:0}),/deadline/);
const one=new DenseWorldCfr(fixture(2),{maximumPasses:1});one.iterate();assert.throws(()=>one.iterate(),/capacity/);
const mutable=fixture(2),copy=new DenseWorldCfr(mutable),copyFP=copy.fingerprint();mutable.stacks[0]=100;assert.equal(copy.fingerprint(),copyFP);checks.push({kind:'atomic-deadline-resource-and-input-copy-controls',clockCalls:calls});
const paths=['scripts/solver-accuracy-dense-worlds/dense-v3.ts','scripts/solver-accuracy-dense-worlds/check-dense-v3.ts'];writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Exposed mechanical fixed-policy recurrence/utility/cache/atomicity controls, floating arithmetic. Not a multiplayer Nash theorem, fresh strategy-quality result, earlier-street/broad or production qualification.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,comparisons:comparisons.map((r:any)=>({players:r.players,objective:r.objective,passes:r.passes,nodes:r.dimensions.nodes,worlds:r.dimensions.worlds}))}));

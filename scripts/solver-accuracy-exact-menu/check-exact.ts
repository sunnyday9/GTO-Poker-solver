import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {ExactMenu} from './exact';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {ContinuationDeadline} from '../solver-accuracy-policy-continuations/continuation';
import {DiagnosticFamily,type PolicyFamily} from '../solver-accuracy-policy-continuations/policies';
import {WitnessFamily} from '../solver-accuracy-policy-continuations/witness-family';
import {evaluateRiver} from '../solver-accuracy-policy-continuations/response-reference';
import type {Fixture} from '../solver-accuracy-rules-replay/reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite exact controls');mkdirSync(out,{recursive:true});
const fixtures:Fixture[]=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8'));
const extremes:PolicyFamily={id:'control-first-last-v1',options:['first','last'],probabilities:(k,o)=>o.actions.map((_,a)=>Number(a===(k==='first'?0:o.actions.length-1)))};
const results=[];let maxRegretError=0,maxSumError=0,maxBehaviorError=0;
for(const f of fixtures){
 const families:PolicyFamily[]=[new DiagnosticFamily('stochastic'),new DiagnosticFamily('fixed-sampled'),extremes];
 if(f===fixtures[0]||f===fixtures[2]){
  const response=evaluateRiver(f,(_s,_h,a)=>a.map(()=>1/a.length));families.push(new WitnessFamily(f,new DiagnosticFamily('stochastic'),[response.responses]));
 }
 for(const family of families)for(const cutoff of [0,1] as const){
  const exact=new ExactMenu(f,family,cutoff);let index=0;
  for(const row of exact.rows.values()){
   // Nonuniform positive/negative regrets, with pure rows deliberately making
   // opponent histories unreachable. The explicit traversal must still visit.
   const pure=(index++%3)===0;
   row.regrets.set(row.actions.map((_,a)=>pure?(a===0?2:-1):a+.5));row.sums.set(row.actions.map((_,a)=>a+1));
  }
  let localRegret=0,localSums=0,localBehavior=0;
  for(let round=0;round<2;round++){
   const expected=new Map([...exact.rows].map(([k,r])=>[k,{regrets:[...r.regrets],sums:[...r.sums]}]));
   for(const world of exact.worlds){
    const trainer=new OutcomeCfr(1,250000);
    for(const [key,row]of exact.rows)trainer.nodes.set(key,{actions:[...row.actions],regrets:[...row.regrets],sums:row.actions.map(()=>0),visits:0});
    chanceCfrIteration(trainer,exact.context.root(world.deal),f.stacks.length,world.probability,2000000,round+1);
    assert.equal(trainer.nodes.size,exact.rows.size);
    for(const [key,row]of exact.rows){const actual=trainer.nodes.get(key)!,sum=expected.get(key)!;for(let a=0;a<row.actions.length;a++){sum.regrets[a]+=actual.regrets[a]-row.regrets[a];sum.sums[a]+=actual.sums[a];}}
   }
   exact.step();
   for(const [key,row]of exact.rows){const e=expected.get(key)!;for(let a=0;a<row.actions.length;a++){localRegret=Math.max(localRegret,Math.abs(row.regrets[a]-e.regrets[a]));localSums=Math.max(localSums,Math.abs(row.sums[a]-e.sums[a]));}}
   assert.ok(localRegret<1e-9,JSON.stringify({id:f.id,family:family.id,cutoff,round,localRegret}));assert.ok(localSums<1e-9);
   // The matrices used by the operator are from the PRE-update profile. Read
   // it independently from the old regrets, rather than the newly committed.
   for(const n of exact.nodes)if(n.state.player>=0&&n.depth>=cutoff){
    const p=n.state.player;
    for(const [h,own]of exact.hands[p].entries()){
     const lifted=exact.context.lift(p,own,n.state.deal.visibleBoard(3),n.state.data.history,n.state.actions(),(key,a)=>{
      const old=expected.get(key)!; // remove this iteration's delta below
      const row=exact.rows.get(key)!,regrets=old.regrets.map((_,i)=>row.regrets[i]-(round+1)*row.dr[i]);
      const total=regrets.reduce((s,v)=>s+Math.max(0,v),0);return regrets.map(v=>total?Math.max(0,v)/total:1/a.length);
     });
     for(let a=0;a<lifted.length;a++)localBehavior=Math.max(localBehavior,Math.abs(lifted[a]-n.behavior[h][a]));
    }
   }
   assert.ok(localBehavior<1e-9);
  }
  maxRegretError=Math.max(maxRegretError,localRegret);maxSumError=Math.max(maxSumError,localSums);maxBehaviorError=Math.max(maxBehaviorError,localBehavior);
  results.push({id:f.id,family:family.id,cutoff,updates:2,regretError:localRegret,sumError:localSums,behaviorError:localBehavior,diagnostics:exact.diagnostics()});
 }
}
// Deadline/resource rejection is explicit and leaves committed numeric state
// intact. Constructor caps are checked before unbounded support expansion.
const f=fixtures[1],family=new DiagnosticFamily('stochastic'),atomic=new ExactMenu(f,family,1);atomic.step();const before=atomic.checkpoint();assert.throws(()=>atomic.step(-1),ContinuationDeadline);assert.deepEqual(atomic.checkpoint(),before);
const originalCheck=Reflect.get(atomic,'checkTime') as ()=>void,passes=atomic.optionPasses;
Reflect.set(atomic,'checkTime',()=>{if(atomic.optionPasses>passes)throw new ContinuationDeadline('Injected deadline after option evaluation starts.');originalCheck.call(atomic);});
assert.throws(()=>atomic.step(),ContinuationDeadline);assert.ok(atomic.optionPasses>passes);assert.deepEqual(atomic.checkpoint(),before);Reflect.set(atomic,'checkTime',originalCheck);atomic.step();
assert.throws(()=>new ExactMenu(f,family,1,{deadline:-1}),ContinuationDeadline);
assert.throws(()=>new ExactMenu(f,family,1,{maxWorldProduct:1}),ResourceLimitError);
assert.throws(()=>new ExactMenu(f,family,1,{maxPublicNodes:1}),ResourceLimitError);
assert.throws(()=>new ExactMenu(f,family,1,{maxCells:1}),ResourceLimitError);
assert.throws(()=>new ExactMenu(f,family,1,{maxRows:1}),ResourceLimitError);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,maxRegretError,maxSumError,maxBehaviorError,abortAndResourceControls:7,boundary:'Frozen exact chance/full-action menu updates agree with explicit private-menu CFR, including raw own-average multiplicity and zero-policy histories. Declared finite river controls only; no broad strategy quality or multiplayer convergence claim.'},null,2));

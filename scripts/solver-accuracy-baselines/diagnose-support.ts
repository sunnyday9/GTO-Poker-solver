import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import type {GameState} from '../../src/solver/game';
import {baselineIteration,BaselineTable} from './operator';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite support diagnosis');mkdirSync(out,{recursive:true});
class Tree implements GameState {
 readonly player:number;constructor(readonly h:number[]=[]){this.player=[1,0,-1][h.length];}
 actions(){return this.player<0?[]:['a','b'];}child(a:string){return new Tree([...this.h,a==='a'?0:1]);}
 informationKey(){return this.h.length?'reply:'+this.h[0]:'opponent';}
 returns(){const v=this.h[0]===this.h[1]?3:-2;return[v,-v,0];}
}
const root=new Tree(),policies=new Map([['opponent',[0,1]],['reply:0',[.3,.7]],['reply:1',[.3,.7]]]);
const historySums=[1,9];
const make=()=>{const t=new OutcomeCfr(1);for(const [key,p]of policies)t.nodes.set(key,{actions:['a','b'],regrets:[...p],sums:[...historySums],visits:10});return t;};
class Need extends Error{constructor(readonly q:number[]){super('Need draw');}}
const results=[];
for(const method of ['legacy','positive'] as const){
 const means=new Map([...policies].map(([k])=>[k,{regrets:[0,0],sums:[0,0]}]));let mass=0;
 const enumerate=(tape:number[],probability:number)=>{
  const t=make();let at=0;t.rng.choose=q=>{if(at===tape.length)throw new Need([...q]);return tape[at++];};
  try{
   if(method==='legacy')t.episode(root,0);else baselineIteration(t,root,0,new BaselineTable(0),()=>'',{traversal:'outcome'});
   mass+=probability;for(const [k,p]of policies){const n=t.nodes.get(k)!,m=means.get(k)!;for(let a=0;a<2;a++){m.regrets[a]+=probability*(n.regrets[a]-p[a]);m.sums[a]+=probability*(n.sums[a]-historySums[a]);}}
  }catch(e){if(!(e instanceof Need))throw e;for(let a=0;a<e.q.length;a++)if(e.q[a]>0)enumerate([...tape,a],probability*e.q[a]);}
 };enumerate([],1);assert.ok(Math.abs(mass-1)<1e-13);
 // Literal full-CFR own-reach averages are .3/.7 at BOTH public replies.
 // Counterfactual regrets are zero after opponent action a (zero policy
 // reach), and [-3.5,1.5] after b. The zero-policy row's average still exists.
 const expected=new Map([['opponent',{regrets:[0,0],sums:[0,0]}],['reply:0',{regrets:[0,0],sums:[.3,.7]}],['reply:1',{regrets:[-3.5,1.5],sums:[.3,.7]}]]);let regretError=0,averageError=0;
 for(const [k,v]of means)for(let a=0;a<2;a++){regretError=Math.max(regretError,Math.abs(v.regrets[a]-expected.get(k)!.regrets[a]));averageError=Math.max(averageError,Math.abs(v.sums[a]-expected.get(k)!.sums[a]));}
 assert.ok(regretError<1e-12);if(method==='legacy')assert.equal(averageError,.7);else assert.ok(averageError<1e-12);results.push({method,proposalMass:mass,regretError,averageError,previousOwnAverage:historySums.map(v=>v/10),expectedFullNextOwnAverage:[1.3/11,9.7/11],rows:[...means]});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'reproduced',results,diagnosis:'Production OutcomeCfr.episode samples opponents from sigma with no exploration; zero-policy public histories are never sampled, so its own-reach average estimator misses their nonzero full-CFR contributions. Positive opponent proposals repair this finite estimator defect. This control does not establish a strategy-quality gain or broad verification.',scope:'GeneralSolver uses this path for larger-support multiplayer games. Heads-up vectors, complete-action traversal and external sampling have separate paths. No production edit in this stage.'},null,2));

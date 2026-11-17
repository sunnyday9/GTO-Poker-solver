import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {externalCfrIteration} from '../../src/solver/external-cfr';
import {supportedOutcomeIteration} from '../../src/solver/supported-outcome-cfr';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite frozen variance evidence');mkdirSync(out,{recursive:true});
class Tree implements GameState {
 constructor(readonly h:number[]=[]){ }
 get player(){return [0,1,2,0,-1][this.h.length];}actions(){return this.player<0?[]:['0','1','2'];}
 child(a:string){return new Tree([...this.h,Number(a)]);}informationKey(){return JSON.stringify([this.player,this.h]);}
 returns(){const [a,b,c,d]=this.h,u=2*a-3*b+c+4*d-5;return[u,-u/2+c,-u/2-c];}
}
const root=new Tree(),policies=new Map<string,number[]>(),expected=new Map<string,{actor:number;regrets:number[];sums:number[]}>(),factor=.37*7;
function full(s:Tree,reach:number[]):number[]{
 if(s.player<0)return s.returns();const actor=s.player,sigma=actor===1?[0,1,0]:actor===2?[.7,.2,.1]:s.h.length?[.2,.5,.3]:[.1,.3,.6];policies.set(s.informationKey(),sigma);
 const child=s.actions().map((a,i)=>full(s.child(a),reach.map((r,p)=>p===actor?r*sigma[i]:r))),value=[0,1,2].map(p=>child.reduce((sum,u,a)=>sum+sigma[a]*u[p],0)),counter=reach.reduce((r,v,p)=>p===actor?r:r*v,1);
 expected.set(s.informationKey(),{actor,regrets:child.map(u=>factor*counter*(u[actor]-value[actor])),sums:sigma.map(v=>factor*reach[actor]*v)});return value;
}full(root,[1,1,1]);
const trainer=()=>{const t=new OutcomeCfr(51);for(const [key,p]of policies)t.nodes.set(key,{actions:['0','1','2'],regrets:[...p],sums:[0,0,0],visits:0});return t;};
class Need extends Error {constructor(readonly q:readonly number[]){super('Need proposal draw');}}
const results=[];
for(let target=0;target<3;target++)for(const traversal of ['external','outcome'] as const){
 const means=new Map([...policies].map(([k])=>[k,{regrets:[0,0,0],sums:[0,0,0]}]));let mass=0,paths=0,regretMse=0,averageMse=0;
 const enumerate=(tape:number[],probability:number)=>{
  const t=trainer();let cursor=0;t.rng.choose=q=>{if(cursor===tape.length)throw new Need(q);return tape[cursor++];};
  try{
   if(traversal==='external')externalCfrIteration(t,root,target,.37,4096,7,.1);else supportedOutcomeIteration(t,root,target,{importance:.37,iterationWeight:7});mass+=probability;paths++;
   for(const [key,p]of policies){const n=t.nodes.get(key)!,mean=means.get(key)!,truth=expected.get(key)!;for(let a=0;a<3;a++){const dr=n.regrets[a]-p[a],ds=n.sums[a],er=truth.actor===target?truth.regrets[a]:0,es=truth.actor===target?truth.sums[a]:0;mean.regrets[a]+=probability*dr;mean.sums[a]+=probability*ds;regretMse+=probability*(dr-er)**2;averageMse+=probability*(ds-es)**2;}}
  }catch(e){if(!(e instanceof Need))throw e;for(let a=0;a<e.q.length;a++)enumerate([...tape,a],probability*e.q[a]);}
 };enumerate([],1);let maxMeanError=0;
 for(const [key,mean]of means){const truth=expected.get(key)!;for(let a=0;a<3;a++)maxMeanError=Math.max(maxMeanError,Math.abs(mean.regrets[a]-(truth.actor===target?truth.regrets[a]:0)),Math.abs(mean.sums[a]-(truth.actor===target?truth.sums[a]:0)));}
 assert.ok(Math.abs(mass-1)<1e-12);assert.ok(maxMeanError<1e-10);results.push({target,traversal,paths,proposalMass:mass,maxMeanError,expectedSquaredRegretError:regretMse,expectedSquaredAverageError:averageMse});
}
for(let target=0;target<3;target++){const a=results.find(r=>r.target===target&&r.traversal==='external')!,b=results.find(r=>r.target===target&&r.traversal==='outcome')!;assert.ok(a.expectedSquaredRegretError<=b.expectedSquaredRegretError+1e-10);assert.ok(a.expectedSquaredAverageError<=b.expectedSquaredAverageError+1e-10);}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Complete ideal proposal enumeration at one frozen3player profile. Error is squared distance from the independent literal full-CFR operator. Measures estimator variation, not learning-trajectory variance, runtime superiority or poker strategy quality.'},null,2));

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {supportedOutcomeIteration} from '../../src/solver/supported-outcome-cfr';
import {Baselines} from './baselines';
import {varianceIteration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
class Tree implements GameState{
 constructor(readonly h:number[]=[],readonly world=0,readonly early=false,readonly merged=false,readonly zero=false){}
 get player(){return this.h.length===4||(this.early&&this.h[0]===0)?-1:[0,1,0,2][this.h.length];}
 actions(){return['0','1'];}child(a:string){return new Tree([...this.h,Number(a)],this.world,this.early,this.merged,this.zero);}
 informationKey(){return JSON.stringify([this.early,this.merged,this.zero,this.player,this.player===0?this.world:'?',this.merged&&this.h.length===1?['hidden-first-action']:this.h]);}
 returns(){const [a=0,b=0,c=0,d=0]=this.h,x=this.early&&this.h[0]===0?2+this.world:2*a-3*b+5*c-7*d+this.world*(1+c),y=-a+4*b-c+2*d-this.world;return[x,y,-x-y];}
}
const policy=(s:Tree)=>s.player===1?(s.zero?[1,0]:[.6,.4]):s.player===2?(s.zero?[0,1]:[.4,.6]):s.h.length?[.2,.8]:[.3,.7];
const states=(root:Tree)=>{const all:Tree[]=[];const walk=(s:Tree)=>{if(s.player<0)return;all.push(s);for(const a of s.actions())walk(s.child(a));};walk(root);return all;};
const leaves=(root:Tree)=>{const all:number[][]=[];const walk=(s:Tree)=>{if(s.player<0){all.push(s.h);return;}for(const a of s.actions())walk(s.child(a));};walk(root);return all;};
const value=(s:Tree,target:number):number=>s.player<0?s.returns()[target]:policy(s).reduce((sum,p,a)=>sum+p*value(s.child(String(a)),target),0);
type Delta={regrets:number[];sums:number[]};
const reference=(root:Tree,target:number,importance:number,weight:number)=>{
 const changes=new Map<string,Delta>();const walk=(s:Tree,own:number,opponents:number)=>{if(s.player<0)return;const p=policy(s),v=value(s,target),key=s.informationKey();if(s.player===target){const d=changes.get(key)??{regrets:[0,0],sums:[0,0]};for(let a=0;a<2;a++){d.regrets[a]+=weight*importance*opponents*(value(s.child(String(a)),target)-v);d.sums[a]+=weight*importance*own*p[a];}changes.set(key,d);}for(let a=0;a<2;a++)walk(s.child(String(a)),s.player===target?own*p[a]:own,s.player===target?opponents:opponents*p[a]);};walk(root,1,1);return changes;
};
const trainer=(roots:Tree[],seed=171717)=>{const t=new OutcomeCfr(seed,1000);for(const root of roots)for(const s of states(root)){const key=s.informationKey(),p=policy(s),old=t.nodes.get(key);if(old)assert.deepEqual(old.regrets,p);else t.nodes.set(key,{actions:['0','1'],regrets:p,sums:[0,0],visits:0});}return t;};
const baseline=(roots:Tree[],target:number,kind:'zero'|'arbitrary'|'oracle')=>{const b=new Baselines(0,100,1000);if(kind!=='zero')for(const root of roots)for(const s of states(root)){const key=s.informationKey(),v:number[]=kind==='oracle'?[value(s.child('0'),target),value(s.child('1'),target)]:[key.length%5-2,3*target-1],k=JSON.stringify([target,key]),old=b.rows.get(k);if(old)assert.deepEqual(old.values,v,'Oracle needs history-distinct fixture');else b.rows.set(k,{actions:['0','1'],values:v,visits:[0,0]});}return b;};
const expectation=(roots:Tree[],worldQ:number[],worldP:number[],target:number,kind:'zero'|'arbitrary'|'oracle')=>{
 const accumulated=new Map<string,Delta>(),estimates:{p:number;v:number}[]=[];let total=0,paths=0;
 for(let w=0;w<roots.length;w++)for(const path of leaves(roots[w])){
  let s=roots[w],mass=worldQ[w];for(const a of path){const p=policy(s),epsilon=s.player===target?.6:.1;mass*=(1-epsilon)*p[a]+epsilon/2;s=s.child(String(a));}total+=mass;paths++;
  const t=trainer(roots),before=t.checkpoint(),b=baseline(roots,target,kind);let at=0;t.rng.choose=()=>path[at++];const v=varianceIteration(t,b,roots[w],target,{importance:worldP[w]/worldQ[w],iterationWeight:3});assert.equal(at,path.length);estimates.push({p:mass,v});
  for(const [key,n]of t.nodes){const old=before.nodes.find(([k])=>k===key)![1],d=accumulated.get(key)??{regrets:[0,0],sums:[0,0]};for(let a=0;a<2;a++){d.regrets[a]+=mass*(n.regrets[a]-old.regrets[a]);d.sums[a]+=mass*(n.sums[a]-old.sums[a]);}accumulated.set(key,d);}
 }
 assert.ok(Math.abs(total-1)<1e-12);const expected=new Map<string,Delta>();for(let w=0;w<roots.length;w++)for(const [key,d]of reference(roots[w],target,1,3)){const e=expected.get(key)??{regrets:[0,0],sums:[0,0]};for(let a=0;a<2;a++){e.regrets[a]+=worldP[w]*d.regrets[a];e.sums[a]+=worldP[w]*d.sums[a];}expected.set(key,e);}
 let maximumError=0;for(const [key,e]of expected){const a=accumulated.get(key)!;for(const field of ['regrets','sums']as const)for(let i=0;i<2;i++){const error=Math.abs(a[field][i]-e[field][i]);maximumError=Math.max(maximumError,error);assert.ok(error<1e-9,`${kind} expected ${field} mismatch ${error}`);}}
 const mean=estimates.reduce((s,x)=>s+x.p*x.v,0),variance=estimates.reduce((s,x)=>s+x.p*(x.v-mean)**2,0);return{target,kind,paths,maximumExpectedUpdateError:maximumError,mean,variance};
};
const controls=[];for(const early of [false,true])for(const merged of [false,true])for(const zero of [false,true])for(const target of [0,1,2])for(const kind of ['zero','arbitrary']as const)controls.push({early,merged,zero,...expectation([new Tree([],0,early,merged,zero)],[1],[1],target,kind)});
for(const target of [0,1,2])for(const kind of ['zero','arbitrary']as const)controls.push({hiddenWorldImportance:true,...expectation([new Tree([],-1,false,true),new Tree([],2,false,true)],[.8,.2],[.25,.75],target,kind)});
const a=new OutcomeCfr(171731,1000),b=new OutcomeCfr(171731,1000),zeroBank=new Baselines(0,100,1000);for(let i=0;i<128;i++){const root=new Tree([],i%2,i%3===0,i%2===0),options={importance:(i%3+1)/2,iterationWeight:i+1};supportedOutcomeIteration(a,root,i%3,options);varianceIteration(b,zeroBank,root,i%3,options);assert.deepEqual(a.checkpoint(),b.checkpoint());}assert.equal(zeroBank.rows.size,0);
const rollback=[];for(const mode of ['visits','terminal','weighted-overflow','baseline-prepare']as const){const t=new OutcomeCfr(171743,1000),bank=new Baselines(.1,100,1000),before=t.checkpoint(),beforeBank=bank.checkpoint();let root:GameState=new Tree();if(mode==='terminal'){const wrap=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),returns:()=>[NaN,NaN,NaN],child:a=>wrap(s.child(a))});root=wrap(root);}if(mode==='baseline-prepare')bank.prepare=()=>{throw Error('Intentional late baseline preparation fault');};assert.throws(()=>varianceIteration(t,bank,root,0,{maxVisits:mode==='visits'?2:512,importance:mode==='weighted-overflow'?1e100:1,iterationWeight:mode==='weighted-overflow'?Number.MAX_VALUE:1}));assert.deepEqual(t.checkpoint(),before);assert.deepEqual(bank.checkpoint(),beforeBank);rollback.push(mode);}
const bank=new Baselines(.1,100,1),t=new OutcomeCfr(171751,1000);varianceIteration(t,bank,new Tree(),0);assert.equal(bank.rows.size,1);const old=bank.checkpoint(),invalid=structuredClone(old);invalid.rows[0][1].values[0]=Infinity;assert.throws(()=>bank.restore(invalid));assert.deepEqual(bank.checkpoint(),old);const copy=new Baselines(.1,100,1);copy.restore(old);assert.deepEqual(copy.checkpoint(),old);
const vanilla=expectation([new Tree()],[1],[1],0,'zero'),oracle=expectation([new Tree()],[1],[1],0,'oracle'),report={status:oracle.variance<1e-20?'passed':'oracle-variance-not-reduced',expectedUpdateControls:controls,zeroBaselineBitwiseEpisodes:128,rollback,baselineCapacityAndAtomicRestore:true,rootVariance:{vanilla:vanilla.variance,oracle:oracle.variance},boundary:'Enumerated finite-game estimator expectations, zero-baseline numeric compatibility and transactional state only. No poker quality, Nash or multiplayer/ICM convergence certificate.'};writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,expectationCases:controls.length,rootVariance:report.rootVariance}));assert.ok(vanilla.variance>1);assert.ok(oracle.variance<1e-20,'Oracle baseline failed to eliminate root sampling variance');

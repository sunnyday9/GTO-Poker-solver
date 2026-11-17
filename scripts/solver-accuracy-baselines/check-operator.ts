import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {externalCfrIteration} from '../../src/solver/external-cfr';
import type {GameState} from '../../src/solver/game';
import {baselineIteration,BaselineTable} from './operator';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite baseline operator controls');mkdirSync(out,{recursive:true});
const utility=([a,b,c,d]:readonly number[])=>{const x=3*(a===b?1:-1)+2*c-d*(b?4:-3),y=2*(b===c?1:-1)-a+d;return[x,y,-x-.5*y];};
class Toy implements GameState {
 readonly player:number;constructor(readonly history:number[]=[]){this.player=[0,1,2,0,-1][history.length];}
 actions(){return this.player<0?[]:['0','1'];}child(a:string){return new Toy([...this.history,Number(a)]);}
 // Own past action and one public signal are retained at the repeated turn;
 // the intervening hidden player2 choice is absent from the information set.
 informationKey(){return JSON.stringify(this.history.length===3?['later0',this.history[0],this.history[1]]:['actor',this.player]);}
 returns(){return utility(this.history);}
}
const root=new Toy(),policies=new Map<string,number[]>();
function discover(s:Toy){if(s.player<0)return;const key=s.informationKey();policies.set(key,s.history.length===3?[.6,.4]:[[.25,.75],[0,1],[2/3,1/3]][s.player]);for(const a of s.actions())discover(s.child(a));}discover(root);
const trainer=()=>{const t=new OutcomeCfr(919,10000);for(const [key,p]of policies)t.nodes.set(key,{actions:['0','1'],regrets:[...p],sums:[0,0],visits:0});return t;};
const empty=()=>new Map([...policies].map(([k])=>[k,{regrets:[0,0],sums:[0,0]}]));
const expected=empty();
function full(s:Toy,reach:number[]):number[]{
 if(s.player<0)return [...s.returns()];const p=policies.get(s.informationKey())!,children=s.actions().map((a,i)=>full(s.child(a),reach.map((v,j)=>j===s.player?v*p[i]:v))),value=[0,1,2].map(j=>children.reduce((sum,u,a)=>sum+p[a]*u[j],0)),counter=reach.reduce((v,r,j)=>j===s.player?v:v*r,1),row=expected.get(s.informationKey())!;
 for(let a=0;a<2;a++){row.regrets[a]+=counter*(children[a][s.player]-value[s.player]);row.sums[a]+=reach[s.player]*p[a];}return value;
}const trueValue=full(root,[1,1,1]);
function exactValue(s:Toy,target:number):number{if(s.player<0)return s.returns()[target];const p=policies.get(s.informationKey())!;return s.actions().reduce((v,a,i)=>v+p[i]*exactValue(s.child(a),target),0);}
const key=(s:GameState,shared:boolean)=>shared?'shared-all-predictions':JSON.stringify((s as Toy).history);
class NeedChoice extends Error{constructor(readonly q:number[]){super('Need finite proposal draw');}}
const results=[];
const factor=.37*7;
for(const traversal of ['external','outcome'] as const)for(const mode of ['none','poor','shared','perfect'] as const)for(let target=0;target<3;target++){
 const mean=empty();let mass=0,rootMean=0,rootSecond=0,samples=0,regretMse=0;
 const makeTable=()=>{const table=new BaselineTable(mode==='none'?0:1000,.25,1000,false);const add=(s:Toy)=>{if(s.player<0)return;const values=mode==='perfect'?s.actions().map(a=>exactValue(s.child(a),target)):[13+s.history.length,-7-s.history.length];table.rows.set(key(s,mode==='shared'),{actions:['0','1'],values,counts:[0,0]});for(const a of s.actions())add(s.child(a));};if(mode!=='none')add(root);return table;};
 const enumerate=(tape:number[],probability:number)=>{
  const t=trainer(),table=makeTable();let cursor=0;t.rng.choose=q=>{if(cursor===tape.length)throw new NeedChoice([...q]);return tape[cursor++];};
  try{
   const result=baselineIteration(t,root,target,table,s=>key(s,mode==='shared'),{traversal,importance:.37,iterationWeight:7});assert.equal(cursor,tape.length);mass+=probability;samples++;rootMean+=probability*result.rootValue;rootSecond+=probability*result.rootValue**2;
   for(const [k,p]of policies){const row=t.nodes.get(k)!,sum=mean.get(k)!,actor=k.startsWith('["later0"')?0:JSON.parse(k)[1];for(let a=0;a<2;a++){const delta=row.regrets[a]-p[a];sum.regrets[a]+=probability*delta;sum.sums[a]+=probability*row.sums[a];const desired=actor===target?factor*expected.get(k)!.regrets[a]:0;regretMse+=probability*(delta-desired)**2;}}
  }catch(e){if(!(e instanceof NeedChoice))throw e;for(let a=0;a<e.q.length;a++)enumerate([...tape,a],probability*e.q[a]);}
 };enumerate([],1);
 let maxError=0;for(const [k,row]of mean){const actor=k.startsWith('["later0"')?0:JSON.parse(k)[1],desired=actor===target?expected.get(k)!:{regrets:[0,0],sums:[0,0]};for(const field of ['regrets','sums'] as const)for(let a=0;a<2;a++)maxError=Math.max(maxError,Math.abs(row[field][a]-factor*desired[field][a]));}
 assert.ok(Math.abs(mass-1)<1e-12);assert.ok(maxError<1e-10,JSON.stringify({traversal,mode,target,maxError}));assert.ok(Math.abs(rootMean-trueValue[target])<1e-10);
 const rootVariance=Math.max(0,rootSecond-rootMean**2);if(mode==='perfect')assert.ok(rootVariance<1e-10);
 results.push({traversal,mode,target,status:'passed',sampledTraversalTrees:samples,proposalMass:mass,maxError,rootVariance,regretMse});
}
// Baseline-free external arithmetic and RNG reproduce the actual production
// operator for successful updates; the prototype additionally rolls back row
// allocation, RNG and prediction state when an update aborts.
const a=trainer(),b=trainer();for(let i=0;i<32;i++){const target=i%3;externalCfrIteration(a,root,target,1,4096,i+1,.1);baselineIteration(b,root,target,new BaselineTable(0),()=>{throw Error('Disabled predictor queried');},{iterationWeight:i+1});assert.deepEqual(b.checkpoint(),a.checkpoint());}
const aborts=[];
for(const failure of ['visits','rows','deadline','utility','prediction-action'] as const){
 const t=failure==='rows'?new OutcomeCfr(321,1):trainer(),table=new BaselineTable(10),before=t.checkpoint(),predictions=table.checkpoint();let s:GameState=root;
 if(failure==='utility'){const replace=(x:GameState):GameState=>({player:x.player,actions:()=>x.actions(),informationKey:()=>x.informationKey(),child:a=>replace(x.child(a)),returns:()=>[NaN,NaN,NaN]});s=replace(root);}
 if(failure==='prediction-action')table.rows.set('bad',{actions:['bad'],values:[1],counts:[0]});const old=table.checkpoint();
 assert.throws(()=>baselineIteration(t,s,0,table,()=>failure==='prediction-action'?'bad':'good',{traversal:'outcome',maxVisits:failure==='visits'?2:4096,deadline:failure==='deadline'?-1:Infinity}));assert.deepEqual(t.checkpoint(),before);assert.deepEqual(table.checkpoint(),failure==='prediction-action'?old:predictions);aborts.push(failure);
}
const bounded=new BaselineTable(1,.25,2),t=trainer();for(let i=0;i<64;i++)baselineIteration(t,root,i%3,bounded,s=>JSON.stringify((s as Toy).history),{traversal:'outcome'});assert.equal(bounded.rows.size,1);assert.ok([...bounded.rows.values()].every(r=>r.values.every(v=>Math.abs(v)<=2)));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,productionExternalBitwiseUpdates:32,atomicAborts:aborts,cacheBoundAndPredictionClipping:true,boundary:'Complete finite proposal expectation matches independently enumerated full CFR with arbitrary/shared/perfect utility predictions. Perfect prediction removes root tail-value variance in these controls; prefix visitation/regret variance can remain. No poker strategy, chance sampler or multiplayer Nash guarantee.'},null,2));

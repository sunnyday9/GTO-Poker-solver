import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {externalCfrIteration} from '../../src/solver/external-cfr';
import {Menus,deferredIteration,deferredCheckpoint} from '../solver-accuracy-deferred-allocation/operator';
import {branchIteration,BranchFailure,firstWorkBound,type Enumeration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
class Tree implements GameState{
 constructor(readonly world=0,readonly early=false,readonly zero=false,readonly tied=false,readonly h:number[]=[]){ }
 get player(){return this.h.length>=5||this.early&&this.h.length===2&&this.h[0]===0?-1:[0,1,2,0,1][this.h.length];}
 actions(){return['0','1'];}child(a:string){return new Tree(this.world,this.early,this.zero,this.tied,[...this.h,Number(a)]);}
 informationKey(){return JSON.stringify([this.player,this.player===1?this.world:0,this.tied?this.h.length:this.h]);}
 returns(){const[a=0,b=0,c=0,d=0,e=0]=this.h,u=4+a-3*b+2*c+5*d-2*e+this.world*(a-b+d-3*e),v=2*b-3*d+4*e+this.world*c;return[u,v,-u-v];}
}
const sigma=(s:GameState)=>{const t=s as Tree;if(t.zero)return s.player===0?(t.h.length?[0,1]:[1,0]):s.player===1?[0,1]:[.75,.25];const p=s.player===0?.3:s.player===1?(t.world?.2:.6):.8;return[p,1-p];};
const expectedValue=(s:GameState,target:number):number=>s.player<0?s.returns()[target]:s.actions().reduce((v,a,i)=>v+sigma(s)[i]*expectedValue(s.child(a),target),0);
class Need extends Error{constructor(readonly q:readonly number[]){super('Need draw');}}
type Delta={r:number[];s:number[]};
const controls:any[]=[];
for(const early of [false,true])for(const zero of [false,true])for(const tied of [false,true])for(const target of [0,1,2]){
 const expected=new Map<string,Delta>();
 for(const world of [0,1]){
  const truth=[.2,.8][world],root=new Tree(world,early,zero,tied);
  // Independent literal full-tree sum, including distinct histories sharing
  // one declared row. Utilities are evaluated by history/world, never key.
  const full=(s:GameState,own:number,other:number)=>{if(s.player<0)return;const p=sigma(s);if(s.player===target){const key=s.informationKey(),d=expected.get(key)??{r:[0,0],s:[0,0]},v=expectedValue(s,target);for(let a=0;a<2;a++){d.r[a]+=truth*1.7*2*other*(expectedValue(s.child(String(a)),target)-v);d.s[a]+=truth*1.7*2*own*p[a];}expected.set(key,d);}for(let a=0;a<2;a++)full(s.child(String(a)),s.player===target?own*p[a]:own,s.player===target?other:other*p[a]);};full(root,1,1);
 }
 for(const enumerate of ['none','first','all']as Enumeration[]){
  const actual=new Map([...expected].map(([k])=>[k,{r:[0,0],s:[0,0]}]));let mass=0,paths=0,mseR=0,mseS=0,maximumCalls=0,maximumFirstBranches=0;
  for(const world of [0,1]){
   const qWorld=[.7,.3][world],root=new Tree(world,early,zero,tied);
   const run=(tape:number[],probability:number)=>{
    const t=new OutcomeCfr(193103,1000),m=new Menus(1000);t.policy=sigma;let cursor=0;t.rng.choose=q=>{assert.ok(q.every(v=>v>0));assert.ok(Math.abs(q.reduce((a,b)=>a+b,0)-1)<1e-12);if(cursor===tape.length)throw new Need(q);return tape[cursor++];};
    try{
     const work=branchIteration(t,m,root,target,{enumerate,importance:1.7*[.2,.8][world]/qWorld,iterationWeight:2});assert.equal(cursor,tape.length);assert.equal(work.calls,work.terminals+work.sampledDecisions+work.enumeratedNodes);assert.equal(work.calls,1+work.sampledDecisions+work.enumeratedActions);
     if(enumerate==='first'){assert.ok(work.enumeratedNodes<=1);assert.ok(work.calls<=firstWorkBound(5,2));}maximumCalls=Math.max(maximumCalls,work.calls);maximumFirstBranches=Math.max(maximumFirstBranches,work.enumeratedNodes);mass+=probability;paths++;
     for(const[key,truth]of expected){const n=t.nodes.get(key),mean=actual.get(key)!;if(n)assert.equal(n.visits,1);for(let a=0;a<2;a++){const r=n?.regrets[a]??0,s=n?.sums[a]??0;mean.r[a]+=probability*r;mean.s[a]+=probability*s;mseR+=probability*(r-truth.r[a])**2;mseS+=probability*(s-truth.s[a])**2;}}
     assert.ok([...t.nodes.keys()].every(k=>expected.has(k)));
    }catch(e){const reason=e instanceof BranchFailure?e.reason:e;if(!(reason instanceof Need))throw e;for(let a=0;a<reason.q.length;a++)run([...tape,a],probability*reason.q[a]);}
   };run([],qWorld);
  }
  assert.ok(Math.abs(mass-1)<1e-10);let error=0;for(const[k,truth]of expected)for(const f of ['r','s']as const)for(let a=0;a<2;a++){error=Math.max(error,Math.abs(actual.get(k)![f][a]-truth[f][a]));assert.ok(Math.abs(actual.get(k)![f][a]-truth[f][a])<1e-9);}
  controls.push({early,zero,tied,target,enumerate,paths,proposalMass:mass,maximumExpectedError:error,expectedSquaredRegretError:mseR,expectedSquaredAverageError:mseS,maximumCalls,maximumEnumeratedNodes:maximumFirstBranches});
 }
}
assert.equal(controls.length,72);
for(const c of controls){const base=controls.find(b=>b.early===c.early&&b.zero===c.zero&&b.tied===c.tied&&b.target===c.target&&b.enumerate==='none');assert.ok(c.expectedSquaredRegretError<=base.expectedSquaredRegretError+1e-8);assert.ok(c.expectedSquaredAverageError<=base.expectedSquaredAverageError+1e-8);}

const project=(t:OutcomeCfr)=>{const c=t.checkpoint();return{rngState:c.rngState,episodes:c.episodes,exploration:c.exploration,nodes:c.nodes.filter(([,n])=>n.visits>0).sort(([a],[b])=>a<b?-1:a>b?1:0)};};
const dynamic=[];
for(const enumerate of ['none','all']as const){const old=new OutcomeCfr(193107,10000,.6,sigma),candidate=new OutcomeCfr(193107,10000,.6,sigma),oldMenus=new Menus(10000),menus=new Menus(10000);for(let i=0;i<300;i++){const root=new Tree(Math.floor(i/3)%2,i%4===0,false,i%5===0),target=i%3,o={importance:1.3,iterationWeight:i+1};if(enumerate==='none')deferredIteration(old,oldMenus,root,target,o);else externalCfrIteration(old,root,target,o.importance,8192,o.iterationWeight);branchIteration(candidate,menus,root,target,{...o,enumerate});assert.deepEqual(project(candidate),project(old));if(enumerate==='none')assert.deepEqual([...menus.rows],[...oldMenus.rows]);else assert.deepEqual([...menus.rows.keys()].sort(),[...old.nodes.keys()].sort());}dynamic.push({enumerate,rotatingUpdaterChecks:300,projectedNumericAndRngIdentical:true});}

const rollbacks:any[]=[];
for(const enumerate of ['first','all']as const)for(const populated of [false,true])for(const fault of ['visits','depth','numeric','menus','late-utility','late-menu','late-actor','policy','sample','overflow','episode-counter','row-counter','deadline-initial','deadline-walk','deadline-after-walk','deadline-after-prepare']){
 const t=new OutcomeCfr(193109,fault==='numeric'?2:1000,.6,sigma),m=new Menus(fault==='menus'?2:1000);if(populated){const key='warm';t.nodes.set(key,{actions:['0','1'],regrets:[1,-2],sums:[3,4],visits:1});m.commit(new Map([[key,JSON.stringify([0,['0','1']])]]));}
 let root:GameState=new Tree(0,false,false,fault!=='numeric'),options:any={enumerate};const base=root as Tree;
 if(fault==='visits')options.maxVisits=enumerate==='first'?10:14;if(fault==='depth')options.maxDepth=2;if(fault==='overflow')options.iterationWeight=Number.MAX_VALUE;if(fault==='episode-counter')t.episodes=Number.MAX_SAFE_INTEGER;
 if(fault==='row-counter'){t.nodes.set(base.informationKey(),{actions:['0','1'],regrets:[1,-2],sums:[3,4],visits:Number.MAX_SAFE_INTEGER});m.commit(new Map([[base.informationKey(),JSON.stringify([0,['0','1']])]]));}
 if(fault==='policy')t.policy=()=>[Number.NaN,0];if(fault==='sample')t.rng.choose=()=>-1;
 if(fault.startsWith('late-')){const wrap=(s:Tree):GameState=>({get player(){return s.player;},actions:()=>fault==='late-menu'&&s.h[0]===1&&s.h.length===1?['x','y']:s.actions(),informationKey:()=>fault==='late-actor'&&s.h[0]===1&&s.h.length===1?base.informationKey():s.informationKey(),child:a=>wrap(s.child(a)),returns:()=>fault==='late-utility'&&s.h[0]===1?[Number.NaN,0,0]:s.returns()});root=wrap(base);}
 // The state-based initial policy needs Tree fields, not wrapper identity.
 if(fault.startsWith('late-'))t.policy=()=>[.3,.7];
 const descriptor=Object.getOwnPropertyDescriptor(performance,'now');let clockCalls=0;
 if(fault==='deadline-initial')options.deadline=-Infinity;
 if(['deadline-walk','deadline-after-walk','deadline-after-prepare'].includes(fault)){
  const at=fault==='deadline-after-prepare'?4:3;options.deadline=1000;Object.defineProperty(performance,'now',{configurable:true,value:()=>++clockCalls>=at?2000:0});
  if(fault==='deadline-walk'){class Long implements GameState{constructor(readonly h:string[]=[]){ }get player(){return this.h.length>=70?-1:0;}actions(){return['0','1'];}informationKey(){return this.h.join(',');}child(a:string){return new Long([...this.h,a]);}returns(){return[1,-1];}}root=new Long();t.policy=()=>[.3,.7];}
 }
 const before=deferredCheckpoint(t,m);let error:unknown;
 try{branchIteration(t,m,root,0,options);}catch(e){error=e;}finally{if(descriptor)Object.defineProperty(performance,'now',descriptor);else delete(performance as any).now;}
 assert.ok(error instanceof BranchFailure,'Missing failure '+fault);assert.deepEqual(deferredCheckpoint(t,m),before,fault);if(fault==='deadline-after-prepare')assert.equal(clockCalls,4);if(fault==='deadline-walk')assert.equal(error.work.calls,65);if(fault.startsWith('late-'))assert.ok(error.work.terminals>0,'First sibling must complete');rollbacks.push({enumerate,populated,fault,calls:error.work.calls,terminals:error.work.terminals});
}
assert.equal(rollbacks.length,64);assert.equal(firstWorkBound(5,2),12);for(const x of [()=>firstWorkBound(-1),()=>firstWorkBound(Number.MAX_SAFE_INTEGER),()=>firstWorkBound(5,31)])assert.throws(x);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',expectedUpdateControls:controls,dynamic,rollbacks,publicBoundInvalidCases:3,boundary:'Finite full-path expectation/MSE controls, dynamic projected comparisons, real late-sibling and post-prepare faults. MSE evidence concerns these frozen fixtures, not learning quality or cold runtime. Old allocation projected out; no multiplayer Nash guarantee.'},null,2));console.log(JSON.stringify({status:'passed',expectedControls:controls.length,dynamicChecks:600,rollbacks:rollbacks.length}));

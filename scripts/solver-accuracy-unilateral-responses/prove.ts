import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {Random} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {icmEquities} from '../../src/solver/icm';
import {responseIteration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
class Tree implements GameState{
 constructor(readonly target:number,readonly world:number,readonly early=false,readonly zero=false,readonly h:number[]=[]){}
 get player(){return this.h.length===4||(this.early&&this.h.length===2&&this.h[0]===0)?-1:[0,1,2,0][this.h.length];}
 actions(){return['0','1'];} child(a:string){return new Tree(this.target,this.world,this.early,this.zero,[...this.h,Number(a)]);}
 informationKey(){assert.equal(this.player,this.target,'Fixed-opponent information key must not be read');return JSON.stringify([this.player,this.h]);}
 returns(){const[a=0,b=0,c=0,d=0]=this.h,u=2+a*3-b*4+c*2+d*5+this.world*(a-b+2*d);return[u,-u+2*c,-2*c];}
}
const policy=(s:GameState)=>{const t=s as Tree;if(t.zero&&s.player===1)return[1,0];return s.player===0?[.3,.7]:s.player===1?[.6,.4]:[.8,.2];};
const value=(s:GameState,target:number):number=>s.player<0?s.returns()[target]:s.actions().reduce((v,a,i)=>v+policy(s)[i]*value(s.child(a),target),0);
const controls=[];
for(const early of [false,true])for(const zero of [false,true])for(const target of [0,1,2]){
 const expected=new Map<string,{r:number[];s:number[]}>(),actual=new Map<string,{r:number[];s:number[]}>();let mass=0;
 for(const world of [0,1]){
  const p=[.25,.75][world],q=[.6,.4][world],root=new Tree(target,world,early,zero);
  const ref=(s:GameState,own:number,others:number)=>{if(s.player<0)return;const sigma=policy(s),actions=s.actions(),v=value(s,target);if(s.player===target){const key=s.informationKey(),d=expected.get(key)??{r:[0,0],s:[0,0]};for(let a=0;a<2;a++){d.r[a]+=p*1.7*3*others*(value(s.child(actions[a]),target)-v);d.s[a]+=p*1.7*3*own*sigma[a];}expected.set(key,d);}for(let a=0;a<2;a++)ref(s.child(actions[a]),s.player===target?own*sigma[a]:own,s.player===target?others:others*sigma[a]);};ref(root,1,1);
  const paths:{choices:number[];mass:number}[]=[];
  const enumerate=(s:GameState,choices:number[],mass:number)=>{if(s.player<0){paths.push({choices,mass});return;}const sigma=policy(s),e=s.player===target?.6:.1;for(let a=0;a<2;a++)enumerate(s.child(s.actions()[a]),[...choices,a],mass*((1-e)*sigma[a]+e/2));};enumerate(root,[],q);
  for(const path of paths){const t=new OutcomeCfr(189001,1000);t.policy=policy;let at=0;t.rng.choose=()=>path.choices[at++];responseIteration(t,root,target,policy,{importance:1.7*p/q,iterationWeight:3});assert.equal(at,path.choices.length);mass+=path.mass;for(const[key,node]of t.nodes){const d=actual.get(key)??{r:[0,0],s:[0,0]};assert.equal(JSON.parse(key)[0],target);for(let a=0;a<2;a++){d.r[a]+=path.mass*node.regrets[a];d.s[a]+=path.mass*node.sums[a];}actual.set(key,d);}}
 }
 assert.ok(Math.abs(mass-1)<1e-12);assert.equal(actual.size,expected.size);let error=0;for(const[key,d]of expected){const a=actual.get(key)!;for(let i=0;i<2;i++)for(const field of ['r','s']as const){error=Math.max(error,Math.abs(a[field][i]-d[field][i]));assert.ok(Math.abs(a[field][i]-d[field][i])<1e-10);}}controls.push({target,early,zero,maximumExpectedUpdateError:error});
}
const rollback=[];for(const mode of ['visits','node-capacity','opponent-policy','terminal','weighted-overflow','deadline','own-menu']as const){
 const t=new OutcomeCfr(189019,mode==='node-capacity'?1:1000),root=new Tree(0,0),before=t.checkpoint();let state:GameState=root,opponent=policy,options:any={};
 if(mode==='visits')options.maxVisits=1;
 if(mode==='opponent-policy')opponent=()=>[Number.NaN,0];
 if(mode==='terminal'){const wrap=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),child:a=>wrap(s.child(a)),returns:()=>[Number.NaN,0,0]});state=wrap(root);}
 if(mode==='weighted-overflow')options.iterationWeight=1e308;
 if(mode==='deadline')options.deadline=-Infinity;
 if(mode==='own-menu'){const key=root.informationKey();t.nodes.set(key,{actions:['wrong','menu'],regrets:[0,0],sums:[0,0],visits:0});}
 const checkpoint=t.checkpoint();assert.throws(()=>responseIteration(t,state,0,opponent,options));assert.deepEqual(t.checkpoint(),checkpoint);rollback.push(mode);if(mode!=='own-menu')assert.deepEqual(t.checkpoint(),before);
}
// Independent six-permutation ICM, separate from production's recurrence.
const prizes=[10,4,0],initial=[6,4,3],exact=(stacks:number[])=>{const result=[0,0,0];for(let a=0;a<3;a++)for(let b=0;b<3;b++)if(a!==b){const c=3-a-b,p=stacks[a]/13*stacks[b]/(13-stacks[a]);[a,b,c].forEach((player,rank)=>result[player]+=p*prizes[rank]);}return result;},start=exact(initial),win=exact([9,2,2]),lose=exact([3,6,4]);
for(const stacks of [initial,[9,2,2],[3,6,4]])exact(stacks).forEach((v,i)=>assert.ok(Math.abs(v-icmEquities(stacks,prizes)[i])<1e-12));
const worlds=[{signal:0,type:0,p:.4},{signal:0,type:1,p:.1},{signal:1,type:0,p:.15},{signal:1,type:1,p:.35}];
class Guess implements GameState{
 constructor(readonly world:number,readonly monetary:boolean,readonly h:string[]=[]){}get player(){return this.h.length===0?1:this.h.length===1?0:-1;}actions(){return this.player===1?['offer','unused']:['0','1','safe'];}child(a:string){return new Guess(this.world,this.monetary,[...this.h,a]);}informationKey(){assert.equal(this.player,0);return JSON.stringify([worlds[this.world].signal,this.h]);}returns(){const action=this.h[1];if(action==='safe')return[0,0,0];const matched=Number(action)===worlds[this.world].type;if(this.monetary)return(matched?win:lose).map((v,i)=>v-start[i]);const u=matched?1:-1;return[u,-u,0];}}
const learned=[];
for(const monetary of [false,true]){
 const roots=worlds.map((_,i)=>new Guess(i,monetary)),keys=[...new Set(roots.flatMap(s=>s.actions().map(a=>s.child(a).informationKey())))],legal=['0','1','safe'];let optimum=-Infinity;
 for(let code=0;code<3**keys.length;code++){let k=code;const strategy=new Map(keys.map(key=>{const a=legal[k%3];k=Math.floor(k/3);return[key,a];}));const ev=roots.reduce((v,s,i)=>v+worlds[i].p*s.child('offer').child(strategy.get(s.child('offer').informationKey())!).returns()[0],0);optimum=Math.max(optimum,ev);}
 const t=new OutcomeCfr(189031,1000),rng=new Random(189029);for(let i=0;i<24000;i++){const world=rng.integer(4);responseIteration(t,roots[world],0,()=>[1,0],{importance:4*worlds[world].p,iterationWeight:i+1});}
 const before=t.checkpoint(),ev=roots.reduce((v,s,i)=>{const own=s.child('offer'),p=t.policy(own,true);return v+worlds[i].p*own.actions().reduce((z,a,k)=>z+p[k]*own.child(a).returns()[0],0);},0);assert.ok(optimum-ev<.03);assert.ok(ev<=optimum+1e-12);assert.deepEqual(t.policy(roots[0].child('offer'),true),t.policy(roots[1].child('offer'),true));assert.deepEqual(t.policy(roots[2].child('offer'),true),t.policy(roots[3].child('offer'),true));assert.deepEqual(t.checkpoint(),before);learned.push({monetary,completedUpdates:t.episodes,exactPureStrategyEnumeration:3**keys.length,optimum,learnedValue:ev,gap:optimum-ev,ownInformationOnly:true});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',expectedUpdateControls:controls,rollback,independentIcmPermutationChecks:3,knownResponseGames:learned,boundary:'Fixed-opponent single-updater finite expectation/learning controls. Only target numeric rows exist. Known finite responses do not establish exact poker best response, multiplayer convergence, context quality or repeated-resolution accuracy.'},null,2));console.log(JSON.stringify({status:'passed',controls:controls.length,rollback,learned}));

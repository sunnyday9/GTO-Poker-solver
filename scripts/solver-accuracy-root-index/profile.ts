import {RootIndexStream,type IndexMode} from './selector';
import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver,generalInformationKey} from '../../src/solver/general-solver';
import type {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {compactSignals,semanticSlots,contextKey,lift,type Observation} from '../solver-accuracy-public-context/context';
import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {Menus,deferredCheckpoint,restoreDeferred} from '../solver-accuracy-deferred-allocation/operator';
import {branchIteration,BranchFailure,firstWorkBound,type Enumeration,type BranchWork} from '../solver-accuracy-branch-sampling/operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;type Position=GameState&{state:HoldemState};export type Output='average'|'current';export type Mode=Enumeration|'production';
const emptyWork=():BranchWork=>({calls:0,terminals:0,sampledDecisions:0,enumeratedNodes:0,enumeratedActions:0,maximumDepth:0,numericPending:0,menusPending:0});
export class TrainingProfile{
 readonly rootIndex:RootIndexStream;readonly base:GeneralSolver;readonly trainer:OutcomeCfr;readonly menus=new Menus(1000000);private frozen=false;attempts=0;rejectedWorlds=0;phase='running';message?:string;readonly attemptedWork=emptyWork();readonly completedWork=emptyWork();readonly maximumEpisodeWork=emptyWork();lastAbortedWork?:Readonly<BranchWork>;
 readonly publicDepthBound:number;readonly publicFirstVisitBound:number;readonly maxVisits:number;readonly maxDepth:number;abortedWorlds=0;lastAbortedProposal?:{index:number;rootIndexBefore:ReturnType<RootIndexStream['snapshot']>;worldRngBefore:number;reason:string};
 get allocation(){return this.enumerate==='production'?'legacy' as const:'deferred' as const;}
 constructor(readonly compiled:Compiled,readonly seed:number,readonly deadline:number,readonly maxUpdates:number,readonly representation:'exact'|'context',readonly enumerate:Mode,readonly rootMode:IndexMode){
  this.rootIndex=new RootIndexStream(rootMode,seed);if(rootMode!=='cycle'&&enumerate==='production')throw Error('Production reference only supports cycle');
  if(compiled.priors.length<3||enumerate==='production'&&representation!=='exact')throw Error('Branch research requires3+players; production reference uses exact observations');
  this.publicDepthBound=compiled.model.config.stacks.reduce((a,b)=>a+b,0)+5*compiled.priors.length;this.publicFirstVisitBound=firstWorkBound(this.publicDepthBound,30);this.maxVisits=enumerate==='none'?Math.min(512,this.publicDepthBound+1):Math.min(8192,this.publicFirstVisitBound);this.maxDepth=Math.min(512,this.publicDepthBound);
  this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);this.trainer=Reflect.get(this.base,'trainer');if(Reflect.get(this.base,'vector'))throw Error('Unexpected heads-up vector dispatch');
 }
 private add(to:BranchWork,work:Readonly<BranchWork>){for(const k of Object.keys(to)as (keyof BranchWork)[])to[k]=k==='maximumDepth'?Math.max(to[k],work[k]):to[k]+work[k];}
 private observe(work:Readonly<BranchWork>){this.add(this.attemptedWork,work);for(const k of Object.keys(this.maximumEpisodeWork)as(keyof BranchWork)[])this.maximumEpisodeWork[k]=Math.max(this.maximumEpisodeWork[k],work[k]);}
 step():boolean{
  if(this.frozen)return false;if(this.enumerate==='production')return this.base.step();if(this.phase!=='running')return false;if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}if(performance.now()>=this.deadline){this.phase='time-budget';return false;}
  const targets:number[]=Reflect.get(this.base,'targets'),target=targets[this.attempts%targets.length],cycleIndex=Math.floor(this.attempts/targets.length)%this.base.priors[this.compiled.model.actor].length;
  if(this.attempts>=4*this.maxUpdates){this.phase='resource-limit';this.message='Root-index world proposal limit';return false;}
  const rootIndexBefore=this.rootIndex.snapshot(),worldRng=Reflect.get(this.base,'rng')as{state:number},worldRngBefore=worldRng.state;let index:number;
  try{index=this.rootIndex.next(cycleIndex,this.base.priors[this.compiled.model.actor].length,this.deadline);}catch(e){if(e instanceof OutcomeDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=String(e);}else throw e;return false;}
  this.attempts++;
  try{
  const sample:{state:Position;importance:number}|null=Reflect.get(this.base,'sample').call(this.base,index);if(!sample){this.rejectedWorlds++;return true;}let root:GameState=sample.state;
  if(this.representation==='context'){const signals=new Map<string,number[][]>(),wrap=(s:Position):GameState=>{if(s.player<0)return s;const o=publicObservation(s.state,s.actions()),map=semanticSlots(this.compiled.model.config,o),token=s.player+':'+o.board.length;let f=signals.get(token);if(!f){f=compactSignals(o.own,o.board);signals.set(token,f);}const key=contextKey(this.compiled.model.config,o,map.slots,f);return{player:s.player,actions:()=>map.slots,informationKey:()=>key,child:a=>{const i=map.slots.indexOf(a);if(i<0)throw Error('Unknown branch semantic action');return wrap(s.child(map.actual[i])as Position);},returns:()=>s.returns()};};root=wrap(sample.state);}
  const work=branchIteration(this.trainer,this.menus,root,target,{enumerate:this.enumerate,importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline,maxVisits:this.maxVisits,maxDepth:this.maxDepth});this.observe(work);this.add(this.completedWork,work);return true;
  }catch(e){
   this.rootIndex.restore(rootIndexBefore);worldRng.state=worldRngBefore;this.abortedWorlds++;this.lastAbortedProposal={index,rootIndexBefore,worldRngBefore,reason:String(e)};
   if(!(e instanceof BranchFailure)){this.phase='error';this.message=String(e);throw e;}
   this.observe(e.work);this.lastAbortedWork=e.work;
   if(e.reason instanceof OutcomeDeadline)this.phase='time-budget';else if(e.reason instanceof ResourceLimitError){this.phase='resource-limit';this.message=String(e.reason);}else{this.phase='error';this.message=String(e);throw e;}return false;
  }
 }
 freeze(){this.frozen=true;}
 checkpoint(){return{schema:'research.root-index-profile.v1' as const,rootMode:this.rootMode,rootIndex:this.rootIndex.diagnostics(),enumerate:this.enumerate,representation:this.representation,...(this.allocation==='deferred'?{deferred:deferredCheckpoint(this.trainer,this.menus)}:{trainer:this.trainer.checkpoint()})};}
 restore(value:ReturnType<TrainingProfile['checkpoint']>){if(value.schema!=='research.root-index-profile.v1'||value.rootMode!==this.rootMode||value.rootIndex.mode!==this.rootMode||value.rootIndex.initialState!==this.rootIndex.initialState||value.enumerate!==this.enumerate||value.representation!==this.representation)throw Error('Incompatible root-index snapshot');this.rootIndex.restore(value.rootIndex);if(!Number.isSafeInteger(value.rootIndex.failedCalls)||value.rootIndex.failedCalls<0)throw Error('Invalid root-index failure count');this.rootIndex.failedCalls=value.rootIndex.failedCalls;if(this.allocation==='deferred'){if(!('deferred'in value))throw Error('Missing branch menus');restoreDeferred(this.trainer,this.menus,value.deferred);}else{if(!('trainer'in value))throw Error('Missing production numeric state');this.trainer.restore(value.trainer);}this.freeze();}
 reader(output:Output):PolicyReader{
  const lookup=(o:Observation)=>{const map=this.representation==='context'?semanticSlots(this.compiled.model.config,o):null,key=map?contextKey(this.compiled.model.config,o,map.slots):generalInformationKey(o.player,o.own,o.board,o.history),actions=map?map.slots:[...o.actions],node=this.trainer.nodes.get(key);if(node&&JSON.stringify(node.actions)!==JSON.stringify(actions))throw Error('Branch reader menu mismatch');const values=node?(output==='average'?node.sums:node.regrets.map(v=>Math.max(0,v))):actions.map(()=>0),sum=values.reduce((a,b)=>a+b,0),probabilities=sum>0?values.map(v=>v/sum):actions.map(()=>1/actions.length),trained=output==='average'?sum>0:(node?.visits??0)>0;return{frequencies:map?lift(map,probabilities):probabilities,covered:this.representation==='exact'&&trained,abstractCovered:this.representation==='context'&&trained,source:(trained?'trained-':'untrained-')+this.representation+'-'+output};};return{policyAt:()=>{throw Error('Branch reader needs own/public observations');},policyAtPublic:lookup};
 }
 diagnostics(){const prior=this.enumerate==='production'?this.base.diagnostics():undefined;return{engine:'isolated-root-index-v1',rootMode:this.rootMode,rootIndex:this.rootIndex.diagnostics(),enumerate:this.enumerate,representation:this.representation,allocation:this.allocation,updates:this.trainer.episodes,numericRows:this.trainer.nodes.size,validatedMenus:this.allocation==='deferred'?this.menus.rows.size:null,rowsNeverUpdated:[...this.trainer.nodes.values()].filter(n=>n.visits===0).length,numericCapacity:250000,menuCapacity:this.allocation==='deferred'?1000000:null,phase:prior?.phase??this.phase,message:prior?.message??this.message,attemptedWorlds:this.enumerate==='production'?null:this.attempts,rejectedWorlds:this.enumerate==='production'?null:this.rejectedWorlds,attemptedWork:this.enumerate==='production'?null:{...this.attemptedWork},completedWork:this.enumerate==='production'?null:{...this.completedWork},maximumEpisodeWork:this.enumerate==='production'?null:{...this.maximumEpisodeWork},lastAbortedWork:this.lastAbortedWork,workBound:{maximumPathEdges:this.publicDepthBound,firstMaximumCalls:this.publicFirstVisitBound,mode:this.enumerate,configuredVisitCap:this.maxVisits,configuredDepthCap:this.maxDepth,guaranteedFirstCompletionWithinCaps:this.publicFirstVisitBound<=this.maxVisits&&this.publicDepthBound<=this.maxDepth,boundary:'Fixed-world integer-chip Holdem only. No time/heap guarantee; not an all-mode bound. Stop on any rejected episode; never skip it and continue.'},productionDispatch:prior?.traversal,frozen:this.frozen,quality:'unmeasured'};}
}

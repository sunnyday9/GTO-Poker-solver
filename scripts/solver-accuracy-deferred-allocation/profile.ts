import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver,generalInformationKey} from '../../src/solver/general-solver';
import type {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {ContextProfile,publicObservation} from '../solver-accuracy-public-context/profile';
import {compactSignals,semanticSlots,contextKey,lift,type Observation} from '../solver-accuracy-public-context/context';
import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {Menus,deferredIteration,deferredCheckpoint,restoreDeferred} from './operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;type Position=GameState&{state:HoldemState};export type Output='average'|'current';
export class TrainingProfile{
 readonly base:GeneralSolver;readonly trainer:OutcomeCfr;readonly menus=new Menus(1000000);private readonly reference?:GeneralSolver|ContextProfile;private frozen=false;attempts=0;phase='running';message?:string;
 constructor(readonly compiled:Compiled,readonly seed:number,readonly deadline:number,readonly maxUpdates:number,readonly representation:'exact'|'context',readonly allocation:'legacy'|'deferred'){
  if(allocation==='legacy'&&representation==='context'){const p=new ContextProfile(compiled,seed,deadline,maxUpdates);this.reference=p;this.base=p.base;this.trainer=p.trainer;}
  else{this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);this.trainer=Reflect.get(this.base,'trainer');if(allocation==='legacy')this.reference=this.base;}
  if(Reflect.get(this.base,'vector')||Reflect.get(this.base,'fullAction')||Reflect.get(this.base,'externalByTarget').some(Boolean))throw Error('Allocation comparison requires the broad supported-outcome branch');
 }
 step():boolean{
  if(this.frozen)return false;if(this.reference)return this.reference.step();if(this.phase!=='running')return false;if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}if(performance.now()>=this.deadline){this.phase='time-budget';return false;}
  const targets:number[]=Reflect.get(this.base,'targets'),target=targets[this.attempts%targets.length],index=Math.floor(this.attempts/targets.length)%this.base.priors[this.compiled.model.actor].length;this.attempts++;if(this.attempts>4*this.maxUpdates){this.phase='resource-limit';this.message='Deferred world proposal limit';return false;}
  const sample:{state:Position;importance:number}|null=Reflect.get(this.base,'sample').call(this.base,index);if(!sample)return true;let root:GameState=sample.state;
  if(this.representation==='context'){const signals=new Map<string,number[][]>(),wrap=(s:Position):GameState=>{if(s.player<0)return s;const o=publicObservation(s.state,s.actions()),map=semanticSlots(this.compiled.model.config,o),token=s.player+':'+o.board.length;let f=signals.get(token);if(!f){f=compactSignals(o.own,o.board);signals.set(token,f);}const key=contextKey(this.compiled.model.config,o,map.slots,f);return{player:s.player,actions:()=>map.slots,informationKey:()=>key,child:a=>{const i=map.slots.indexOf(a);if(i<0)throw Error('Unknown deferred semantic action');return wrap(s.child(map.actual[i])as Position);},returns:()=>s.returns()};};root=wrap(sample.state);}
  try{deferredIteration(this.trainer,this.menus,root,target,{importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline});return true;}catch(e){if(e instanceof OutcomeDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=e.message;}else throw e;return false;}
 }
 freeze(){this.frozen=true;}
 checkpoint(){return this.allocation==='deferred'?{deferred:deferredCheckpoint(this.trainer,this.menus)}:{trainer:this.trainer.checkpoint()};}
 /** Lookup reconstruction only: sampler/counter state is not resumable. */
 restore(value:ReturnType<TrainingProfile['checkpoint']>){if(this.allocation==='deferred'){if(!value.deferred)throw Error('Missing deferred state');restoreDeferred(this.trainer,this.menus,value.deferred);}else{if(!value.trainer)throw Error('Missing legacy trainer');this.trainer.restore(value.trainer);}this.freeze();}
 reader(output:Output):PolicyReader{
  const lookup=(o:Observation)=>{const map=this.representation==='context'?semanticSlots(this.compiled.model.config,o):null,key=map?contextKey(this.compiled.model.config,o,map.slots):generalInformationKey(o.player,o.own,o.board,o.history),actions=map?map.slots:[...o.actions],node=this.trainer.nodes.get(key);if(node&&JSON.stringify(node.actions)!==JSON.stringify(actions))throw Error('Allocation reader menu mismatch');const values=node?(output==='average'?node.sums:node.regrets.map(v=>Math.max(0,v))):actions.map(()=>0),sum=values.reduce((a,b)=>a+b,0),probabilities=sum>0?values.map(v=>v/sum):actions.map(()=>1/actions.length),trained=output==='average'?sum>0:(node?.visits??0)>0;return{frequencies:map?lift(map,probabilities):probabilities,covered:this.representation==='exact'&&trained,abstractCovered:this.representation==='context'&&trained,source:(trained?'trained-':'untrained-')+this.representation+'-'+output,coverageBasis:output==='average'?'positive-average-mass':'completed-updater-visit'};};
  return{policyAt:()=>{throw Error('Allocation readers require explicit own/public observations');},policyAtPublic:lookup};
 }
 diagnostics(){const prior=this.reference?.diagnostics();return{engine:'isolated-deferred-allocation-v1',representation:this.representation,allocation:this.allocation,updates:this.trainer.episodes,numericRows:this.trainer.nodes.size,validatedMenus:this.allocation==='deferred'?this.menus.rows.size:this.trainer.nodes.size,rowsNeverUpdated:[...this.trainer.nodes.values()].filter(n=>n.visits===0).length,numericCapacity:250000,menuCapacity:this.allocation==='deferred'?1000000:250000,phase:prior?.phase??this.phase,message:prior?.message??this.message,frozen:this.frozen,quality:'unmeasured'};}
}

import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline,supportedOutcomeIteration} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {compactSignals,contextKey,semanticSlots,lift,type Observation} from './context';
type Compiled=ReturnType<typeof compileGeneralPosition>;
type Position=GameState&{state:HoldemState};
export const publicObservation=(s:HoldemState,actions:readonly string[]=s.actions()):Observation=>({player:s.player,own:s.deal.holes[s.player],board:s.deal.visibleBoard(s.data.street),history:s.data.history,actions,betting:s.data});
export class ContextProfile{
 readonly base:GeneralSolver;readonly trainer:OutcomeCfr;readonly targets:number[];attempts=0;phase='running';message?:string;private frozen=false;
 constructor(readonly compiled:Compiled,seed:number,readonly deadline:number,readonly maxUpdates=500000){
  this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);this.trainer=new OutcomeCfr(seed,250000);this.targets=Reflect.get(this.base,'targets');
 }
 step():boolean{
  if(this.frozen||this.phase!=='running')return false;if(performance.now()>=this.deadline){this.phase='time-budget';return false;}if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}
  const target=this.targets[this.attempts%this.targets.length],index=Math.floor(this.attempts/this.targets.length)%this.base.priors[this.compiled.model.actor].length;this.attempts++;
  if(this.attempts>this.maxUpdates*4){this.phase='resource-limit';this.message='Compatible range proposal limit';return false;}
  const sample:{state:Position;importance:number}|null=Reflect.get(this.base,'sample').call(this.base,index);if(!sample)return true;
  const signals=new Map<string,number[][]>(),wrap=(s:Position):GameState=>{
   if(s.player<0)return{player:-1,actions:()=>[],child:()=>{throw Error('Terminal child');},informationKey:()=>{throw Error('Terminal key');},returns:()=>s.returns()};
   const o=publicObservation(s.state,s.actions()),map=semanticSlots(this.compiled.model.config,o),token=s.player+':'+o.board.length;let f=signals.get(token);if(!f){f=compactSignals(o.own,o.board);signals.set(token,f);}const key=contextKey(this.compiled.model.config,o,map.slots,f);
   return{player:s.player,actions:()=>map.slots,child:a=>{const i=map.slots.indexOf(a);if(i<0)throw Error('Unknown semantic action');return wrap(s.child(map.actual[i]) as Position);},informationKey:()=>key,returns:()=>s.returns()};
  };
  try{supportedOutcomeIteration(this.trainer,wrap(sample.state),target,{importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline});return true;}
  catch(e){if(e instanceof OutcomeDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=e.message;}else throw e;return false;}
 }
 policyAt(){throw Error('Context lookup requires own/public DTO');return{frequencies:[],covered:false};}
 policyAtPublic(o:Observation){const map=semanticSlots(this.compiled.model.config,o),key=contextKey(this.compiled.model.config,o,map.slots),node=this.trainer.nodes.get(key);if(node&&node.actions.join('|')!==map.slots.join('|'))throw Error('Semantic average mismatch');const total=node?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:lift(map,total?node!.sums.map(v=>v/total):map.slots.map(()=>1/map.slots.length)),covered:false,abstractCovered:total>0,source:total?'trained-context-average':'uniform-untrained'};}
 freeze(){this.frozen=true;}
 diagnostics(){return{engine:'isolated-public-context-v1',updates:this.trainer.episodes,informationSets:this.trainer.nodes.size,phase:this.phase,message:this.message,frozen:this.frozen,quality:'unmeasured',approximation:'Coarse private-signal prefixes and public betting context, injective semantic wagers. Imperfect recall; no Nash theorem.'};}
}
export class ContextPriorProfile{
 readonly exact:GeneralSolver;
 constructor(readonly compiled:Compiled,readonly blueprint:ContextProfile,seed:number,deadline:number,maxUpdates=500000){
  blueprint.freeze();this.exact=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);
  const initial=(s:GameState)=>{const h=Reflect.get(s,'state') as HoldemState;if(!h)throw Error('Missing exact actor seam');const p=blueprint.policyAtPublic(publicObservation(h,s.actions())).frequencies;return p.map(v=>.99*v+.01/p.length);};
  Reflect.set(this.exact,'trainer',new OutcomeCfr(seed,250000,.6,initial));
 }
 step(){return this.exact.step();}
 policyAt(){throw Error('Prior fallback requires own/public DTO');return{frequencies:[],covered:false};}
 policyAtPublic(o:Observation){const exact=this.exact.policyAt(o.player,o.own,o.board,o.history,o.actions);if(exact.covered)return{...exact,abstractCovered:false};const prior=this.blueprint.policyAtPublic(o);return{...prior,frequencies:prior.frequencies.map(v=>.99*v+.01/o.actions.length),source:prior.abstractCovered?'frozen-context-prior':'uniform-untrained'};}
 diagnostics(){return{...this.exact.diagnostics(),engine:'isolated-frozen-context-prior-v1',blueprint:this.blueprint.diagnostics()};}
}

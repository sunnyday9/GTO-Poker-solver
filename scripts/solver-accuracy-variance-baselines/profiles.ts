import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {supportedOutcomeIteration,OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {compactSignals,semanticSlots,contextKey,lift,type Observation} from '../solver-accuracy-public-context/context';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {FoldBaselines,integrateFold} from './fold';
import {varianceIteration} from './operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;
type Position=GameState&{state:HoldemState};
export class FoldProfile{
 readonly base:GeneralSolver;readonly trainer:OutcomeCfr;readonly bank:FoldBaselines;readonly targets:number[];readonly chip:boolean;attempts=0;phase='running';message?:string;
 constructor(readonly compiled:Compiled,seed:number,readonly deadline:number,readonly maxUpdates:number,readonly representation:'exact'|'context',readonly cut:boolean,readonly analytic:boolean){
  this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);
  if(Reflect.get(this.base,'vector')||Reflect.get(this.base,'fullAction')||Reflect.get(this.base,'externalByTarget').some(Boolean))throw Error('Research fold profile requires the declared broad outcome branch');
  this.trainer=Reflect.get(this.base,'trainer');this.targets=Reflect.get(this.base,'targets');this.chip=compiled.valuation===undefined;const bound=this.chip?compiled.model.config.stacks.reduce((a,b)=>a+b,0):1;this.bank=new FoldBaselines(this.chip,0,bound,250000);
 }
 step():boolean{
  if(this.phase!=='running')return false;if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}if(performance.now()>=this.deadline){this.phase='time-budget';return false;}
  const target=this.targets[this.attempts%this.targets.length],index=Math.floor(this.attempts/this.targets.length)%this.base.priors[this.compiled.model.actor].length;this.attempts++;if(this.attempts>4*this.maxUpdates){this.phase='resource-limit';this.message='Compatible world proposal limit';return false;}
  const sample:{state:Position;importance:number}|null=Reflect.get(this.base,'sample').call(this.base,index);if(!sample)return true;let root:GameState=sample.state;
  if(this.representation==='context'){
   const signals=new Map<string,number[][]>(),wrap=(s:Position):GameState=>{if(s.player<0)return s;const o=publicObservation(s.state,s.actions()),map=semanticSlots(this.compiled.model.config,o),token=s.player+':'+o.board.length;let f=signals.get(token);if(!f){f=compactSignals(o.own,o.board);signals.set(token,f);}const key=contextKey(this.compiled.model.config,o,map.slots,f);return{player:s.player,state:s.state,actions:()=>map.slots,informationKey:()=>key,child:a=>{const at=map.slots.indexOf(a);if(at<0)throw Error('Unknown semantic action');return wrap(s.child(map.actual[at])as Position);},returns:()=>s.returns()}as GameState;};root=wrap(sample.state);
  }
  if(this.cut)root=integrateFold(root,target,this.chip);
  const options={importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline};
  try{if(this.analytic&&this.chip)varianceIteration(this.trainer,this.bank,root,target,options);else supportedOutcomeIteration(this.trainer,root,target,options);return true;}
  catch(e){if(e instanceof OutcomeDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=e.message;}else throw e;return false;}
 }
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){if(this.representation!=='exact')throw Error('Context fold lookup requires explicit own/public DTO');return this.base.policyAt(player,own,board,history,actions);}
 policyAtPublic(o:Observation){if(this.representation==='exact')return{...this.base.policyAt(o.player,o.own,o.board,o.history,o.actions),abstractCovered:false};const map=semanticSlots(this.compiled.model.config,o),node=this.trainer.nodes.get(contextKey(this.compiled.model.config,o,map.slots));if(node&&node.actions.join('|')!==map.slots.join('|'))throw Error('Context fold policy action mismatch');const sum=node?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:lift(map,sum?node!.sums.map(v=>v/sum):map.slots.map(()=>1/map.slots.length)),covered:false,abstractCovered:sum>0,source:sum?'trained-context-average':'uniform-untrained'};}
 diagnostics(){return{engine:'isolated-fold-utility-v1',representation:this.representation,updates:this.trainer.episodes,rows:this.trainer.nodes.size,phase:this.phase,message:this.message,chip:this.chip,foldTailIntegrated:this.cut&&this.chip,knownFoldActionBaseline:this.analytic&&this.chip,quality:'unmeasured'};}
}

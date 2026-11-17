import type {GameState} from '../../src/solver/game';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {supportedOutcomeIteration,OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {HoldemState} from '../../src/solver/holdem';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {featureKey,privateSignals} from './features';
type Compiled=ReturnType<typeof compileGeneralPosition>;
type Position=GameState&{state:HoldemState};
export class FeatureBlueprint {
 readonly trainer:OutcomeCfr;readonly base:GeneralSolver;readonly targets:number[];attempts=0;phase='running';message?:string;private frozen=false;
 constructor(readonly compiled:Compiled,readonly seed:number,readonly deadline:number,readonly maxUpdates=100000,readonly maxNodes=100000){
  this.base=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.ceil(deadline-performance.now())),maxUpdates,maxInformationSets:maxNodes},compiled.valuation);this.trainer=new OutcomeCfr(seed,maxNodes);this.targets=Reflect.get(this.base,'targets');
 }
 step():boolean{
  if(this.frozen||this.phase!=='running')return false;if(performance.now()>=this.deadline){this.phase='time-budget';return false;}if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}
  const target=this.targets[this.attempts%this.targets.length],index=Math.floor(this.attempts/this.targets.length)%this.base.priors[this.compiled.model.actor].length;this.attempts++;
  const sample:{state:Position;importance:number}|null=Reflect.get(this.base,'sample').call(this.base,index);if(!sample)return true;
  const signals=new Map<string,number[][]>(),wrap=(s:Position):GameState=>({player:s.player,actions:()=>s.actions(),child:a=>wrap(s.child(a) as Position),returns:()=>s.returns(),informationKey:()=>{const count=[0,3,4,5][s.state.data.street],token=s.player+':'+count;let f=signals.get(token);if(!f){f=privateSignals(s.state.deal.holes[s.player],s.state.deal.visibleBoard(s.state.data.street));signals.set(token,f);}return JSON.stringify(['own-public-street-signals-v1',s.player,f,s.state.data.history,s.actions()]);}});
  try{supportedOutcomeIteration(this.trainer,wrap(sample.state),target,{importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline});return true;}
  catch(error){if(error instanceof OutcomeDeadline)this.phase='time-budget';else if(error instanceof ResourceLimitError){this.phase='resource-limit';this.message=error.message;}else throw error;return false;}
 }
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){
  const n=this.trainer.nodes.get(featureKey(player,own,board,history,actions)),sum=n?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:sum?n!.sums.map(v=>v/sum):actions.map(()=>1/actions.length),source:sum?'trained-abstract-average':'uniform-untrained',abstractCovered:sum>0,covered:false};
 }
 freeze(){this.frozen=true;}
 diagnostics(){return{engine:'isolated-street-feature-blueprint-v1',updates:this.trainer.episodes,informationSets:this.trainer.nodes.size,phase:this.phase,message:this.message,frozen:this.frozen,exactCoverage:false,feature:'Own/public street signals with full public actions and remembered earlier abstract signals; approximate policy, not GTO reference'};}
}
/** Frozen learned blueprint as strictly positive initial behavior, retaining
 * exact local keys in the v8 operator. Diagnostic seam only; not production.
 * Unknown exact averages use the same complete blueprint, explicitly tagged. */
export class PriorProfile {
 readonly exact:GeneralSolver;
 constructor(readonly compiled:Compiled,readonly blueprint:FeatureBlueprint,seed:number,deadline:number,maxUpdates=100000){
  blueprint.freeze();
  this.exact=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);
  const initial=(s:GameState)=>{const h=Reflect.get(s,'state') as HoldemState;if(!h)throw Error('Missing diagnostic actor seam');const p=blueprint.policyAt(s.player,h.deal.holes[s.player],h.deal.visibleBoard(h.data.street),h.data.history,s.actions()).frequencies;return p.map(v=>.99*v+.01/p.length);};
  Reflect.set(this.exact,'trainer',new OutcomeCfr(seed,250000,.6,initial));
 }
 step(){return this.exact.step();}
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){const local=this.exact.policyAt(player,own,board,history,actions);if(local.covered)return{...local,abstractCovered:false};const prior=this.blueprint.policyAt(player,own,board,history,actions);return{...prior,frequencies:prior.frequencies.map(v=>.99*v+.01/actions.length),source:prior.abstractCovered?'frozen-abstract-prior':'uniform-untrained'};}
 diagnostics(){return{...this.exact.diagnostics(),engine:'isolated-frozen-prior-general-v1',blueprint:this.blueprint.diagnostics(),exactCoverage:true};}
}

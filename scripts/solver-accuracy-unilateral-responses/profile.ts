import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import type {PolicyReader,PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {contextKey,semanticSlots,lift,type Slots,type Observation} from '../solver-accuracy-public-context/context';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {responseIteration} from './operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;
type Position=GameState&{state:HoldemState};
type Decision=GameState&{state:HoldemState;observation?:Observation;slots?:Slots};
export function publicRead(reader:PolicyReader,o:PublicObservation){return reader.policyAtPublic?reader.policyAtPublic(o):reader.policyAt(o.player,o.own,o.board,o.history,o.actions);}
export class ResponseProfile implements PolicyReader{
 readonly sampler:GeneralSolver;readonly trainer:OutcomeCfr;attempts=0;phase='running';message?:string;private frozen=false;
 constructor(readonly compiled:Compiled,readonly fixed:PolicyReader,readonly target:number,readonly seed:number,readonly deadline:number,readonly maxUpdates=500000){
  if(!Number.isInteger(target)||target<0||target>=compiled.priors.length)throw Error('Invalid response target');
  this.sampler=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates,maxInformationSets:250000},compiled.valuation);
  if(Reflect.get(this.sampler,'vector')||Reflect.get(this.sampler,'fullAction')||Reflect.get(this.sampler,'externalByTarget').some(Boolean))throw Error('Response research sampler requires declared broad outcome branch');
  this.trainer=new OutcomeCfr(seed,250000,.6,s=>{const d=s as Decision;if(!d.observation||!d.slots)throw Error('Missing target-only initial observation');const p=this.initial(d.observation);return d.slots.actual.map(a=>p[d.observation!.actions.indexOf(a)]);});
 }
 private initial(o:Observation){if(o.player!==this.target)throw Error('Response lookup for another player');const p=publicRead(this.fixed,o).frequencies;return p.map(v=>.99*v+.01/p.length);}
 private wrap(s:Position):Decision{
  if(s.player<0)return s;
  if(s.player!==this.target)return{player:s.player,state:s.state,actions:()=>s.actions(),informationKey:()=>{throw Error('Fixed opponent has no response information row');},child:a=>this.wrap(s.child(a)as Position),returns:()=>s.returns()};
  const o=publicObservation(s.state,s.actions()),map=semanticSlots(this.compiled.model.config,o),key=contextKey(this.compiled.model.config,o,map.slots);
  return{player:s.player,state:s.state,observation:o,slots:map,actions:()=>map.slots,informationKey:()=>key,child:a=>{const i=map.slots.indexOf(a);if(i<0)throw Error('Unknown target response action');return this.wrap(s.child(map.actual[i])as Position);},returns:()=>s.returns()};
 }
 step(){
  if(this.frozen||this.phase!=='running')return false;if(performance.now()>=this.deadline){this.phase='time-budget';return false;}if(this.trainer.episodes>=this.maxUpdates){this.phase='update-budget';return false;}
  const index=this.attempts%this.compiled.priors[this.compiled.model.actor].length;this.attempts++;if(this.attempts>4*this.maxUpdates){this.phase='resource-limit';this.message='Response world proposal limit';return false;}
  const sample:{state:Position;importance:number}|null=Reflect.get(this.sampler,'sample').call(this.sampler,index);if(!sample)return true;
  try{responseIteration(this.trainer,this.wrap(sample.state),this.target,s=>{if(s.player===this.target)throw Error('Target read as fixed opponent');const h=(s as Decision).state;return publicRead(this.fixed,publicObservation(h,s.actions())).frequencies;},{importance:sample.importance,iterationWeight:this.trainer.episodes+1,deadline:this.deadline});return true;}
  catch(e){if(e instanceof OutcomeDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=e.message;}else throw e;return false;}
 }
 freeze(){this.frozen=true;}
 policyAt(){throw Error('Response requires explicit own/public observation');return{frequencies:[],covered:false};}
 policyAtPublic(o:PublicObservation){if(o.player!==this.target)throw Error('Response lookup for another player');const map=semanticSlots(this.compiled.model.config,o),node=this.trainer.nodes.get(contextKey(this.compiled.model.config,o,map.slots));if(node&&node.actions.join('|')!==map.slots.join('|'))throw Error('Response lookup menu mismatch');const total=node?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:total?lift(map,node!.sums.map(v=>v/total)):this.initial(o),covered:false,abstractCovered:total>0,source:total?'trained-unilateral-context-response':'smoothed-fixed-target-fallback'};}
 diagnostics(){return{engine:'isolated-fixed-opponent-response-v1',target:this.target,seed:this.seed,updates:this.trainer.episodes,attempts:this.attempts,rows:this.trainer.nodes.size,phase:this.phase,message:this.message,frozen:this.frozen,quality:'unmeasured',approximation:'Own/public context sharing; imperfect recall. Fixed opponent policy, original declared canonical action menu. No exact BR or multiplayer Nash claim.'};}
}

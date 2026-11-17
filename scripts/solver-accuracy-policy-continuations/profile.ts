import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {Random,type GameState} from '../../src/solver/game';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {generalInformationKey} from '../../src/solver/general-solver';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {FeasibleSampler} from '../solver-accuracy-broad-vectors/feasible-sampler';
import {vectorExternalIteration,VectorDeadline,type VectorState} from '../solver-accuracy-broad-vectors/vector-operator';
import {DiagnosticFamily,type PolicyFamily} from './policies';
import {PolicyContinuation,ContinuationDeadline} from './continuation';
import {PublicCache,PublicHoldem} from './public-cache';
type Compiled=ReturnType<typeof compileGeneralPosition>;
export interface ProfileBudget{seed:number;maxMs:number;maxUpdates:number;maxInformationSets:number;maxVisits:number;publicCacheNodes:number;valueCacheEntries:number}
const defaults:ProfileBudget={seed:41,maxMs:5000,maxUpdates:100000,maxInformationSets:250000,maxVisits:4096,publicCacheNodes:8192,valueCacheEntries:4096};
const zeroState:VectorState={player:-1,actions:()=>[],child(){throw Error('Zero sample touched a game');},updaterKey(){throw Error('Zero sample touched a key');},opponentKey(){throw Error('Zero sample touched a key');},utilities(){throw Error('Zero sample touched utility');}};
export class CompactProfile{
 readonly budget:ProfileBudget;readonly compiled:Compiled;readonly trainer:OutcomeCfr;readonly sampler:FeasibleSampler;readonly rolloutRng:Random;readonly family:PolicyFamily;readonly continuation:PolicyContinuation;readonly publicCache:PublicCache;readonly valueMemo=new Map<string,readonly number[]>();
 readonly targets:number[];readonly started=performance.now();phase='running';message?:string;zeroSupport=0;committed=0;rowTouches=0;publicVisits=0;valueHits=0;
 constructor(compiled:Compiled,readonly method:'uncut'|'stochastic'|'fixed-sampled',budget:Partial<ProfileBudget>={},readonly cutoff=1,family?:PolicyFamily){
  this.budget={...defaults,...budget};for(const[k,v]of Object.entries(this.budget))if(!Number.isSafeInteger(v)||v<(k==='seed'||k.endsWith('Nodes')||k==='valueCacheEntries'?0:1))throw Error('Invalid compact profile budget.');if(!['uncut','stochastic','fixed-sampled'].includes(method))throw Error('Invalid profile method.');
  const original=compiled.valuation;this.compiled={...compiled,model:structuredClone(compiled.model),priors:structuredClone(compiled.priors)};
  if(original)this.compiled.valuation={...original,returns:state=>{const key=JSON.stringify(state.settle().stacks),found=this.valueMemo.get(key);if(found){this.valueHits++;return found;}const value=Object.freeze([...original.returns(state)]);if(this.valueMemo.size<this.budget.valueCacheEntries)this.valueMemo.set(key,value);return value;}};
  this.trainer=new OutcomeCfr(this.budget.seed,this.budget.maxInformationSets);this.sampler=new FeasibleSampler(this.compiled.priors,this.compiled.model.board.map(card),new Random(this.budget.seed^0x6a09e667),1);this.rolloutRng=new Random(this.budget.seed^0xbb67ae85);this.family=family??new DiagnosticFamily(method==='fixed-sampled'?'fixed-sampled':'stochastic',821);this.continuation=new PolicyContinuation(this.compiled,this.family,cutoff,'rollout',this.rolloutRng,{deadline:this.started+this.budget.maxMs});
  const model=this.compiled.model,active=model.data.remaining.flatMap((left,p)=>left>0&&!model.data.folded[p]?[p]:[]);this.targets=[model.actor,...active.filter(p=>p!==model.actor)];this.publicCache=new PublicCache(model.data,this.budget.publicCacheNodes);
 }
 value(state:HoldemState){return this.compiled.valuation?this.compiled.valuation.returns(state):state.returns();}
 step(){if(this.phase!=='running')return false;if(this.trainer.episodes>=this.budget.maxUpdates){this.phase='update-budget';return false;}if(performance.now()-this.started>=this.budget.maxMs){this.phase='time-budget';return false;}const before=[this.sampler.rng.state,this.rolloutRng.state],target=this.targets[this.trainer.episodes%this.targets.length];
  try{const plan=this.sampler.sample(target);if(plan.zeroReason){vectorExternalIteration(this.trainer,zeroState,target,plan.weights,this.trainer.episodes+1,.1,this.budget.maxVisits,this.started+this.budget.maxMs);this.zeroSupport++;return true;}
   const holes=plan.holes.map((h,p)=>p===target?plan.own[0].cards:h),deal=new Deal(holes,plan.board,false),root=new PublicHoldem(this.compiled.model.config,deal,this.compiled.model.data,this.publicCache,this.budget.publicCacheNodes?this.publicCache.root:undefined),state=this.method==='uncut'?new Uncut(this,root):this.continuation.node(root),work=vectorExternalIteration(this.trainer,toVector(state,target),target,plan.weights,this.trainer.episodes+1,.1,this.budget.maxVisits,this.started+this.budget.maxMs);this.committed++;this.rowTouches+=work.rowTouches;this.publicVisits+=work.publicVisits;return true;
  }catch(error){this.sampler.rng.state=before[0];this.rolloutRng.state=before[1];if(error instanceof VectorDeadline||error instanceof ContinuationDeadline)this.phase='time-budget';else if(error instanceof ResourceLimitError){this.phase='resource-limit';this.message=error.message;}else throw error;return false;}
 }
 read(key:string,actions:readonly string[]){const row=this.trainer.nodes.get(key);if(row&&row.actions.join('|')!==actions.join('|'))throw Error('Compact policy action mismatch.');const total=row?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:total?row!.sums.map(v=>v/total):actions.map(()=>1/actions.length),covered:total>0};}
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){
  if(this.method==='uncut'){const row=this.read(generalInformationKey(player,own,board,history),actions);return{...row,menuCovered:false,continuation:false,source:row.covered?'trained-local-average':'uniform-local-fallback'};}
  let key='',support=false;const frequencies=this.continuation.lift(player,own,board,history,actions,(k,a)=>{key=k;const row=this.read(k,a);support=row.covered;return row.frequencies;}),continuation=key.startsWith('["private-policy-menu-v1"');return{frequencies,covered:continuation?false:support,menuCovered:continuation&&support,continuation,source:continuation?'diagnostic-continuation-mixture':support?'trained-local-average':'uniform-local-fallback'};
 }
 rootActions(){const used=new Set(this.compiled.model.board.map(card)),holes:number[][]=[];for(let p=0;p<this.compiled.priors.length;p++){const h=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c)).slice(0,2);holes.push(h);h.forEach(c=>used.add(c));}const board=[...this.compiled.model.board.map(card),...Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c)).slice(0,5-this.compiled.model.board.length)];return[...new HoldemState(this.compiled.model.config,new Deal(holes,board,false),this.compiled.model.data).actions()];}
 rootPolicies(){const actions=this.rootActions(),m=this.compiled.model;return this.sampler.ranges[m.actor].map(h=>({...h,...this.policyAt(m.actor,h.cards,m.board.map(card),m.data.history,actions)}));}
 checkpoint(){return{trainer:this.trainer.checkpoint(),sampler:this.sampler.rng.state,rollout:this.rolloutRng.state,zeroSupport:this.zeroSupport,committed:this.committed};}
 diagnostics(){const root=this.rootPolicies();return{engine:'isolated-compact-policy-profile-v2',method:this.method,family:this.method==='uncut'?null:this.family.id,quality:'unmeasured',phase:this.phase,message:this.message,updates:this.trainer.episodes,committed:this.committed,zeroSupport:this.zeroSupport,informationSets:this.trainer.nodes.size,rootCovered:root.filter(r=>r.covered).length,rootMenuCovered:root.filter(r=>r.menuCovered).length,rootTotal:root.length,rowTouches:this.rowTouches,publicVisits:this.publicVisits,rolloutWork:this.continuation.work,publicCacheNodes:this.publicCache.nodes,valueCacheEntries:this.valueMemo.size,valueCacheHits:this.valueHits,elapsedMs:performance.now()-this.started,coverageBoundary:'Local-action average coverage and diagnostic-menu coverage are separate; a defined continuation is not a locally trained row or a verified blueprint.'};}
}
class Uncut implements GameState{
 readonly player:number;private key?:string;constructor(readonly profile:CompactProfile,readonly state:HoldemState){this.player=state.player;}actions(){return this.state.actions();}informationKey(){return this.key??=generalInformationKey(this.player,this.state.deal.holes[this.player],this.state.deal.visibleBoard(this.state.data.street),this.state.data.history);}child(a:string){return new Uncut(this.profile,this.state.child(a));}returns(){return this.profile.value(this.state);}
}
const toVector=(s:GameState,target:number):VectorState=>({player:s.player,actions:()=>s.actions(),child:a=>toVector(s.child(a),target),updaterKey:()=>s.informationKey(),opponentKey:()=>s.informationKey(),utilities:()=>[s.returns()[target]]});

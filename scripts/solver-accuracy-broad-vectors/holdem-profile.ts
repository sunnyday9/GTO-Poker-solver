import {Deal,HoldemState,type BettingState} from '../../src/solver/holdem';
import {card,rankHand} from '../../src/solver/cards';
import {Random} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {generalInformationKey,type GeneralPolicyRow} from '../../src/solver/general-solver';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {ConditionalSampler,type ConditionalPlan} from './conditional-sampler-v2';
import {FeasibleSampler} from './feasible-sampler';
import {vectorExternalIteration,VectorDeadline,type VectorState} from './vector-operator';

interface PublicNode {data:BettingState;actions?:readonly string[];children:Map<string,PublicNode>;keys:Map<number,string>}
const publicNode=(data:BettingState):PublicNode=>({data,children:new Map(),keys:new Map()});
const zeroState:VectorState={player:-1,actions:()=>[],child(){throw Error('Zero support touched a game');},updaterKey(){throw Error('Zero support touched a key');},opponentKey(){throw Error('Zero support touched a key');},utilities(){throw Error('Zero support touched utilities');}};
type Compiled=ReturnType<typeof compileGeneralPosition>;
export interface PrototypeBudget {seed:number;maxMs:number;maxUpdates:number;maxInformationSets:number;batch:number;kernel:boolean;cacheNodes:number;feasibleBatch:boolean}
const defaults:PrototypeBudget={seed:41,maxMs:5000,maxUpdates:100000,maxInformationSets:250000,batch:8,kernel:true,cacheNodes:8192,feasibleBatch:false};
interface SampleContext {plan:ConditionalPlan;deal:Deal;ranks:Float64Array;ranked:Uint8Array}
class RankDeal extends Deal{constructor(readonly original:Deal,readonly target:number,readonly value:number){super(original.holes,original.board,false);}override rank(p:number){return p===this.target?this.value:this.original.rank(p);}}

export class ConditionalProfile{
 readonly trainer:OutcomeCfr;readonly sampler:ConditionalSampler;readonly budget:PrototypeBudget;readonly model:Compiled['model'];readonly priors:Compiled['priors'];
 readonly started=performance.now();readonly targets:number[];readonly root:PublicNode;readonly cache={nodes:1,keys:0};
 phase='running';message?:string;zeroSupport=0;rowTouches=0;publicVisits=0;kernelEvaluations=0;directEvaluations=0;seen=0;unknown=0;
 constructor(readonly compiled:Compiled,budget:Partial<PrototypeBudget>={}){
  this.budget={...defaults,...budget};this.model=structuredClone(compiled.model);
  for(const key of ['seed','maxMs','maxUpdates','maxInformationSets','batch','cacheNodes'] as const)if(!Number.isSafeInteger(this.budget[key])||this.budget[key]<(key==='seed'||key==='cacheNodes'?0:1))throw Error('Invalid prototype budget '+key);
  const Sampler=this.budget.feasibleBatch?FeasibleSampler:ConditionalSampler;
  this.sampler=new Sampler(compiled.priors,this.model.board.map(card),new Random(this.budget.seed^0x6a09e667),this.budget.batch);this.priors=this.sampler.ranges;
  this.trainer=new OutcomeCfr(this.budget.seed,this.budget.maxInformationSets);const active=this.model.config.stacks.flatMap((_,p)=>!this.model.data.folded[p]&&this.model.data.remaining[p]>0?[p]:[]);this.targets=[this.model.actor,...active.filter(p=>p!==this.model.actor)];this.root=publicNode(this.model.data);
 }
 key(state:HoldemState,own:readonly number[],node?:PublicNode){
  const visible=[0,3,4,5][state.data.street];let token=(53+Math.min(...own)+1)*53+Math.max(...own)+1;
  if(visible>=3){let a=state.deal.board[0],b=state.deal.board[1],c=state.deal.board[2],t:number;if(a>b){t=a;a=b;b=t;}if(b>c){t=b;b=c;c=t;}if(a>b){t=a;a=b;b=t;}token=((token*53+a+1)*53+b+1)*53+c+1;}
  for(let i=3;i<visible;i++)token=token*53+state.deal.board[i]+1;
  let key=node?.keys.get(token);if(key===undefined){key=generalInformationKey(state.player,own,state.deal.visibleBoard(state.data.street),state.data.history);if(node&&this.cache.keys<this.budget.maxInformationSets){node.keys.set(token,key);this.cache.keys++;}}
  if(state.data.history.length!==this.model.data.history.length){this.seen++;if(!this.trainer.nodes.get(key)?.sums.some(v=>v>0))this.unknown++;}return key;
 }
 value(state:HoldemState,target:number){return (this.compiled.valuation?this.compiled.valuation.returns(state):state.returns())[target];}
 utilities(state:HoldemState,context:SampleContext):Float64Array{
  const {plan}=context,result=new Float64Array(plan.indices.length),valid=plan.weights.flatMap((w,i)=>w>0?[i]:[]);
  if(!this.budget.kernel){for(const i of valid){const holes=plan.holes.map((h,p)=>p===plan.target?plan.own[i].cards:h),deal=new Deal(holes,plan.board,false);result[i]=this.value(new HoldemState(state.config,deal,state.data),plan.target);this.directEvaluations++;}return result;}
  // This prototype accepts only compileGeneralPosition's built-in chip/ICM
  // valuation. Custom hole-dependent terminal valuations are not supported.
  if(state.data.folded[plan.target]||state.data.folded.filter(v=>!v).length===1){const value=this.value(state,plan.target);for(const i of valid)result[i]=value;this.kernelEvaluations++;return result;}
  const others=[...new Set(state.data.folded.flatMap((folded,p)=>!folded&&p!==plan.target?[state.deal.rank(p)]:[]))].sort((a,b)=>a-b),values=new Map<number,number>();
  for(const i of valid){if(!context.ranked[i]){context.ranks[i]=rankHand([...plan.own[i].cards,...plan.board]);context.ranked[i]=1;}const rank=context.ranks[i];let lo=0,hi=others.length;while(lo<hi){const mid=(lo+hi)>>>1;if(others[mid]<rank)lo=mid+1;else hi=mid;}const outcome=2*lo+Number(others[lo]===rank);
   let value=values.get(outcome);if(value===undefined){value=this.value(new HoldemState(state.config,new RankDeal(context.deal,plan.target,rank),state.data),plan.target);values.set(outcome,value);this.kernelEvaluations++;}result[i]=value;
  }return result;
 }
 createState(plan:ConditionalPlan):HoldemVectorState{
  const first=plan.weights.findIndex(w=>w>0);if(first<0)throw Error('Do not construct a private world for zero support.');const holes=plan.holes.map((h,p)=>p===plan.target?plan.own[first].cards:h),deal=new Deal(holes,plan.board,false),context={plan,deal,ranks:new Float64Array(plan.indices.length),ranked:new Uint8Array(plan.indices.length)};return new HoldemVectorState(this,new HoldemState(this.model.config,deal,this.model.data),context,this.budget.cacheNodes?this.root:undefined);
 }
 step():boolean{
  if(this.phase!=='running')return false;if(this.trainer.episodes>=this.budget.maxUpdates){this.phase='update-budget';return false;}if(performance.now()-this.started>=this.budget.maxMs){this.phase='time-budget';return false;}
  const target=this.targets[this.trainer.episodes%this.targets.length],plan=this.sampler.sample(target),weight=this.trainer.episodes+1;
  try{
   if(plan.zeroReason){this.zeroSupport++;vectorExternalIteration(this.trainer,zeroState,target,plan.weights,weight,.1,4096,this.started+this.budget.maxMs);return true;}
   const work=vectorExternalIteration(this.trainer,this.createState(plan),target,plan.weights,weight,.1,4096,this.started+this.budget.maxMs);this.rowTouches+=work.rowTouches;this.publicVisits+=work.publicVisits;return true;
  }catch(error){if(error instanceof VectorDeadline)this.phase='time-budget';else if(error instanceof ResourceLimitError){this.phase='resource-limit';this.message=error.message;}else throw error;return false;}
 }
 rootActions(){const used=new Set(this.model.board.map(card)),holes:number[][]=[];for(let p=0;p<this.priors.length;p++){const h=Array.from({length:52},(_,c)=>c).filter(c=>!used.has(c)).slice(0,2);holes.push(h);for(const c of h)used.add(c);}const board=[...this.model.board.map(card),...Array.from({length:52},(_,c)=>c).filter(c=>!used.has(c)).slice(0,5-this.model.board.length)],s=new HoldemState(this.model.config,new Deal(holes,board,false),this.model.data),actions=[...s.actions()];if(!actions.includes(this.model.recordedAction)){s.child(this.model.recordedAction);actions.push(this.model.recordedAction);}return actions;}
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){const n=this.trainer.nodes.get(generalInformationKey(player,own,board,history));if(n&&n.actions.join('|')!==actions.join('|'))throw Error('Prototype policy action mismatch');const total=n?.sums.reduce((a,b)=>a+b,0)??0;return{actions:[...actions],frequencies:total?n!.sums.map(v=>v/total):actions.map(()=>1/actions.length),covered:total>0,updates:n?.visits??0,source:total?'trained-average' as const:'uniform-untrained' as const};}
 rootPolicies():GeneralPolicyRow[]{const a=this.rootActions();return this.priors[this.model.actor].map(h=>({cards:h.cards,weight:h.weight,...this.policyAt(this.model.actor,h.cards,this.model.board.map(card),this.model.data.history,a)}));}
 diagnostics(){const rows=this.rootPolicies();return{engine:'isolated-conditional-vector-v1',quality:'unmeasured',updates:this.trainer.episodes,informationSets:this.trainer.nodes.size,rootCovered:rows.filter(r=>r.covered).length,rootTotal:rows.length,rootCoverage:rows.reduce((s,r)=>s+(r.covered?r.weight:0),0),phase:this.phase,message:this.message,zeroSupport:this.zeroSupport,rowTouches:this.rowTouches,publicVisits:this.publicVisits,kernelEvaluations:this.kernelEvaluations,directEvaluations:this.directEvaluations,continuationFallbackRate:this.seen?this.unknown/this.seen:0,elapsedMs:performance.now()-this.started,batch:this.budget.batch,cache:this.cache};}
}
export class HoldemVectorState implements VectorState{
 readonly player:number;
 constructor(readonly profile:ConditionalProfile,readonly state:HoldemState,readonly context:SampleContext,readonly node?:PublicNode){this.player=state.player;}
 actions(){if(this.node?.actions)return this.node.actions;const actions=[...this.state.actions()];if(this.player>=0&&this.state.data.history.length===this.profile.model.data.history.length&&!actions.includes(this.profile.model.recordedAction)){this.state.child(this.profile.model.recordedAction);actions.push(this.profile.model.recordedAction);}return this.node?(this.node.actions=Object.freeze(actions)):actions;}
 child(action:string){let node=this.node?.children.get(action),state:HoldemState;if(node)state=new HoldemState(this.state.config,this.context.deal,node.data);else{state=this.state.child(action);if(this.node&&this.profile.cache.nodes<this.profile.budget.cacheNodes){node=publicNode(state.data);this.node.children.set(action,node);this.profile.cache.nodes++;}}return new HoldemVectorState(this.profile,state,this.context,node);}
 updaterKey(index:number){return this.profile.key(this.state,this.context.plan.own[index].cards,this.node);}
 opponentKey(){return this.profile.key(this.state,this.state.deal.holes[this.player],this.node);}
 utilities(){return this.profile.utilities(this.state,this.context);}
}

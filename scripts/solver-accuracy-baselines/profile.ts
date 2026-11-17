import {Random,type GameState} from '../../src/solver/game';
import {HoldemState} from '../../src/solver/holdem';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {generalInformationKey} from '../../src/solver/general-solver';
import {card,canonicalBoard} from '../../src/solver/cards';
import {publicDeal} from '../../src/analysis/session-model';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {PublicCache,PublicHoldem} from '../solver-accuracy-policy-continuations/public-cache';
import {PublicJointSampler} from './sampler';
import {baselineIteration,BaselineTable,BaselineDeadline} from './operator';
type Compiled=ReturnType<typeof compileGeneralPosition>;
export type PredictionMode='none'|'public'|'own';
export interface ProfileBudget {seed:number;maxMs:number;maxUpdates:number;maxInformationSets:number;maxPredictions:number;predictionClip:number;publicCacheNodes:number;maxVisits:number;traversal:'dispatch'|'external'|'outcome'}
const defaults:ProfileBudget={seed:41,maxMs:5000,maxUpdates:100000,maxInformationSets:250000,maxPredictions:8192,predictionClip:1000000000,publicCacheNodes:8192,maxVisits:4096,traversal:'dispatch'};
/** Isolated uncut private-deal profile. Only payoff predictions are shared;
 * exact strategy keys and legal actions remain those of the full position. */
export class BaselineProfile {
 readonly started=performance.now();readonly budget:ProfileBudget;readonly trainer:OutcomeCfr;readonly sampler:PublicJointSampler;readonly table:BaselineTable;readonly cache:PublicCache;readonly targets:number[];readonly traversal:'external'|'outcome';readonly rootActions:string[];
 attempts=0;zeroSupport=0;committed=0;visits=0;sampledNodes=0;predictionHits=0;phase='running';message?:string;
 constructor(readonly compiled:Compiled,readonly mode:PredictionMode,budget:Partial<ProfileBudget>={}){
  this.budget={...defaults,...budget};
  for(const [k,v]of Object.entries(this.budget))if(k!=='traversal'&&(!Number.isSafeInteger(v)||Number(v)<(k==='seed'||k==='maxPredictions'||k==='publicCacheNodes'?0:1)))throw Error('Invalid baseline profile budget.');
  if(!['dispatch','external','outcome'].includes(this.budget.traversal)||!['none','public','own'].includes(mode))throw Error('Invalid baseline profile method.');
  this.trainer=new OutcomeCfr(this.budget.seed,this.budget.maxInformationSets);this.sampler=new PublicJointSampler(compiled.priors,compiled.model.board,compiled.model.actor,new Random(this.budget.seed^0x6a09e667));
  const active=compiled.model.data.remaining.flatMap((v,p)=>v>0&&!compiled.model.data.folded[p]?[p]:[]);this.targets=[compiled.model.actor,...active.filter(p=>p!==compiled.model.actor)];
  this.traversal=this.budget.traversal==='dispatch'?(this.targets.every(p=>this.sampler.ranges[p].length<=64)?'external':'outcome'):this.budget.traversal;
  this.table=new BaselineTable(mode==='none'?0:this.budget.maxPredictions,.25,this.budget.predictionClip);this.cache=new PublicCache(compiled.model.data,this.budget.publicCacheNodes);
  const publicRoot=new HoldemState(compiled.model.config,publicDeal(compiled.priors.length,compiled.model.board),compiled.model.data);this.rootActions=[...publicRoot.actions()];if(!this.rootActions.includes(compiled.model.recordedAction)){publicRoot.child(compiled.model.recordedAction);this.rootActions.push(compiled.model.recordedAction);}
 }
 step(){
  if(this.phase!=='running')return false;if(this.attempts>=this.budget.maxUpdates){this.phase='update-budget';return false;}if(performance.now()-this.started>=this.budget.maxMs){this.phase='time-budget';return false;}
  const cycle=this.targets.length,target=this.targets[this.attempts%cycle],index=Math.floor(this.attempts/cycle)%this.sampler.ranges[this.compiled.model.actor].length,rngBefore=this.sampler.rng.state;
  const sample=this.sampler.sample(index);if(!sample){this.attempts++;this.zeroSupport++;return true;}
  const state=new PublicHoldem(this.compiled.model.config,sample.deal,this.compiled.model.data,this.cache,this.budget.publicCacheNodes?this.cache.root:undefined),root=new Position(this,state);
  try{
   const work=baselineIteration(this.trainer,root,target,this.table,s=>{
    const x=(s as Position).state,board=x.deal.visibleBoard(x.data.street);
    return this.mode==='own'?generalInformationKey(target,x.deal.holes[target],board,x.data.history):JSON.stringify(['public-utility-baseline-v1',target,canonicalBoard(board),x.data.history]);
   },{traversal:this.traversal,importance:sample.importance,iterationWeight:this.attempts+1,maxVisits:this.budget.maxVisits,deadline:this.started+this.budget.maxMs});
   this.attempts++;this.committed++;this.visits+=work.visits;this.sampledNodes+=work.sampledNodes;this.predictionHits+=work.predictionHits;return true;
  }catch(e){this.sampler.rng.state=rngBefore;if(e instanceof BaselineDeadline)this.phase='time-budget';else if(e instanceof ResourceLimitError){this.phase='resource-limit';this.message=e.message;}else throw e;return false;}
 }
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]){const node=this.trainer.nodes.get(generalInformationKey(player,own,board,history));if(node&&node.actions.join('|')!==actions.join('|'))throw Error('Baseline query action mismatch.');const sum=node?.sums.reduce((a,b)=>a+b,0)??0;return{frequencies:sum?node!.sums.map(v=>v/sum):actions.map(()=>1/actions.length),covered:sum>0};}
 rootPolicies(){const m=this.compiled.model;return this.sampler.ranges[m.actor].map(h=>({cards:h.cards,weight:h.weight,...this.policyAt(m.actor,h.cards,m.board.map(card),m.data.history,this.rootActions)}));}
 checkpoint(){return{trainer:this.trainer.checkpoint(),predictions:this.table.checkpoint(),samplerRng:this.sampler.rng.state,attempts:this.attempts,zeroSupport:this.zeroSupport};}
 diagnostics(){const roots=this.rootPolicies();return{engine:'isolated-uncut-baseline-profile-v1',mode:this.mode,traversal:this.traversal,phase:this.phase,message:this.message,attempts:this.attempts,zeroSupport:this.zeroSupport,updates:this.committed,informationSets:this.trainer.nodes.size,predictionRows:this.table.rows.size,predictionHits:this.predictionHits,sampledNodes:this.sampledNodes,predictionHitRate:this.sampledNodes?this.predictionHits/this.sampledNodes:0,visits:this.visits,rootCovered:roots.filter(r=>r.covered).length,rootTotal:roots.length,rootCoverage:roots.reduce((sum,r)=>sum+(r.covered?r.weight:0),0),elapsedMs:performance.now()-this.started};}
}
class Position implements GameState {
 readonly player:number;constructor(readonly profile:BaselineProfile,readonly state:HoldemState){this.player=state.player;}
 actions(){const a=[...this.state.actions()],m=this.profile.compiled.model;if(this.player>=0&&this.state.data.history.length===m.data.history.length&&!a.includes(m.recordedAction)){this.state.child(m.recordedAction);a.push(m.recordedAction);}return a;}
 child(a:string){return new Position(this.profile,this.state.child(a));}
 informationKey(){return generalInformationKey(this.player,this.state.deal.holes[this.player],this.state.deal.visibleBoard(this.state.data.street),this.state.data.history);}
 returns(){return this.profile.compiled.valuation?this.profile.compiled.valuation.returns(this.state):this.state.returns();}
}

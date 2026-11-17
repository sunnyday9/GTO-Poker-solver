import type { DecisionModel } from '../../src/analysis/session-model';
import type { GameState } from '../../src/solver/game';
import { Random } from '../../src/solver/game';
import { Deal, HoldemState, validateConfig } from '../../src/solver/holdem';
import type { BettingState } from '../../src/solver/holdem';
import { card, validateCards,canonicalBoard } from '../../src/solver/cards';
import { OutcomeCfr } from '../../src/solver/outcome-cfr';
import { ResourceLimitError } from '../../src/solver/cfr';
import type { RangePriors } from '../../src/solver/session-solver';
import type { TerminalValuation } from '../../src/solver/tournament-value';
import { chanceCfrIteration } from '../../src/solver/chance-cfr';
import { RangeProfileCfr } from '../../src/solver/range-profile';
import { externalCfrIteration,ExternalDeadline } from '../../src/solver/external-cfr';
import { supportedOutcomeIteration,OutcomeDeadline } from '../../src/solver/supported-outcome-cfr';

import {forecastExternalWork,type ForecastLimits,type WorkForecast} from './forecast';

export const GENERAL_ENGINE = 'isolated-selective-general-v1' as const;
export interface GeneralBudget { seed:number; maxUpdates:number; maxMs:number; maxInformationSets:number }
export const GENERAL_BUDGET:GeneralBudget={seed:41,maxUpdates:100000,maxMs:5000,maxInformationSets:250000};
export interface GeneralDiagnostics {
  engine:typeof GENERAL_ENGINE; quality:'unmeasured'; updates:number; informationSets:number;
  elapsedMs:number; rootCovered:number; rootTotal:number; rootCoverage:number;
  phase:'running'|'time-budget'|'update-budget'|'resource-limit'; message?:string;
  continuationFallbackRate:number;
  coverageBasis?:'declared-public-tree'|'encountered-public-tree'|'sampled-visits';
  traversal:'adaptive-action-sampling'|'full-action-chance-sampling'|'outcome-sampling'|'external-action-sampling'|'range-vector-full-chance'|'range-vector-public-chance'|'range-vector-public-outcome';
  samplingForecast?:WorkForecast;externalTargets:number[];samplingUpdates:{external:number;outcome:number};
  abstraction:'exact private cards and public observations; declared finite wager sizes';
}
export interface GeneralPolicyRow { cards:number[]; weight:number; actions:string[]; frequencies:number[]; covered:boolean; updates:number; source:'trained-average'|'uniform-untrained' }

/** Exact observations: no strength buckets, other private cards, or unrevealed board cards. */
export function generalInformationKey(player:number, own:readonly number[], board:readonly number[], history:readonly string[]):string {
  return JSON.stringify([player,[...own].sort((a,b)=>a-b),canonicalBoard(board),history]);
}
interface PublicStateNode {data:BettingState;actions?:readonly string[];children:Map<string,PublicStateNode>;information:Map<number,string>}
interface PublicStateCache {nodes:number;keys:number;maxKeys:number}
const publicNode=(data:BettingState):PublicStateNode=>({data,children:new Map(),information:new Map()});
class PositionState implements GameState {
  readonly player:number;
  private key:string|undefined;
  constructor(readonly state:HoldemState,readonly model:DecisionModel,readonly valuation?:TerminalValuation,readonly observe?:(key:string,root:boolean)=>void,readonly shared?:PublicStateNode,readonly cache?:PublicStateCache){this.player=state.player;}
  actions():readonly string[]{
    if(this.shared?.actions)return this.shared.actions;
    const actions=[...this.state.actions()];
    // A recorded public off-menu wager must be representable when propagating a range.
    if(this.player>=0&&this.state.data.history.length===this.model.data.history.length&&!actions.includes(this.model.recordedAction)){
      this.state.child(this.model.recordedAction);actions.push(this.model.recordedAction);
    }
    return this.shared?(this.shared.actions=Object.freeze(actions)):actions;
  }
  child(action:string):PositionState{
    let next=this.shared?.children.get(action),state:HoldemState;
    if(next)state=new HoldemState(this.state.config,this.state.deal,next.data,this.state.initialPot);
    else{state=this.state.child(action);if(this.shared&&this.cache&&this.cache.nodes<8192){next=publicNode(state.data);this.shared.children.set(action,next);this.cache.nodes++;}}
    // Only immutable PUBLIC betting data crosses private worlds. The sampled
    // deal and valuation stay on this visit; no cached terminal payoff/rank.
    return new PositionState(state,this.model,this.valuation,this.observe,next,this.cache);
  }
  informationKey():string{
    if(this.key===undefined){
      const own=this.state.deal.holes[this.player],visible=[0,3,4,5][this.state.data.street];
      // Up to seven base-53 digits plus a leading one fit exactly below 2^53.
      // Own cards and the atomic flop are canonical. Turn/river reveal order
      // is retained; future cards never enter the key. Actor/history are fixed
      // by the shared public node. Sort3 without allocating on cache hits.
      let token=(53+Math.min(own[0],own[1])+1)*53+Math.max(own[0],own[1])+1;
      if(visible>=3){let a=this.state.deal.board[0],b=this.state.deal.board[1],c=this.state.deal.board[2],t:number;if(a>b){t=a;a=b;b=t;}if(b>c){t=b;b=c;c=t;}if(a>b){t=a;a=b;b=t;}token=((token*53+a+1)*53+b+1)*53+c+1;}
      for(let i=3;i<visible;i++)token=token*53+this.state.deal.board[i]+1;
      this.key=this.shared?.information.get(token);
      if(this.key===undefined){this.key=generalInformationKey(this.player,own,this.state.deal.visibleBoard(this.state.data.street),this.state.data.history);if(this.shared&&this.cache&&this.cache.keys<this.cache.maxKeys){this.shared.information.set(token,this.key);this.cache.keys++;}}
      this.observe?.(this.key,this.state.data.history.length===this.model.data.history.length);
    }return this.key;
  }
  returns():readonly number[]{return this.valuation?this.valuation.returns(this.state):this.state.returns();}
}
interface MaskHand {cards:number[];weight:number;low:number;high:number}
function masks(cards:readonly number[]):[number,number]{let low=0,high=0;for(const c of cards){if(c<32)low|=1<<c;else high|=1<<(c-32);}return[low,high];}

/** Public joint-profile solve, shared by the position tool and practice worker.
 * Tractable public trees traverse every action; larger trees sample outcomes
 * and rotate the updating player. Chance proposals are importance corrected;
 * unknown information sets remain explicitly
 * uniform. A computation budget is not an equilibrium-quality certificate.
 */
export class SelectiveSolver {
  readonly model:DecisionModel;readonly priors:RangePriors;readonly budget:GeneralBudget;
  private readonly ranges:MaskHand[][];private readonly trainer:OutcomeCfr;private readonly rng:Random;
  private readonly started=performance.now();private readonly targets:number[];
  private attempts=0;
  private continuationSeen=0;private continuationUnknown=0;
  private readonly fullAction:boolean;
  private readonly externalAction:boolean;
  private readonly externalByTarget:boolean[];private readonly forecast?:WorkForecast;
  private externalUpdates=0;private outcomeUpdates=0;
  private readonly vector?:RangeProfileCfr;
  private readonly publicRoot:PublicStateNode;
  private readonly publicCache:PublicStateCache;
  private phase:GeneralDiagnostics['phase']='running';private message:string|undefined;
  constructor(model:DecisionModel,priors:RangePriors,budget:Partial<GeneralBudget>={},readonly valuation?:TerminalValuation,readonly forecastLimits:Partial<ForecastLimits>={}){
    this.model=structuredClone(model);this.budget={...GENERAL_BUDGET,...budget};
    this.publicRoot=publicNode(this.model.data);this.publicCache={nodes:1,keys:0,maxKeys:this.budget.maxInformationSets};
    // Offline convergence studies may request five minutes. Live practice
    // keeps its separate 30-second ceiling and unchanged five-second default.
    for(const [key,min,max]of [['seed',0,0xffffffff],['maxUpdates',1,1000000],['maxMs',1,600000],['maxInformationSets',100,1000000]]as const){const value=this.budget[key];if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error(`Invalid general solver budget: ${key}`);}
    if(Object.keys(budget).some(k=>!Object.hasOwn(GENERAL_BUDGET,k)))throw new Error('Unknown general solver budget.');
    const config=validateConfig(model.config),players=config.stacks.length,board=model.board.map(card);
    validateCards(board);
    if(players<2||players>9||model.actors.length!==players||priors.length!==players||![0,3,4,5].includes(board.length)||board.length!==[0,3,4,5][model.data.street]||model.actor!==model.data.actor||model.actor<0||model.actor>=players)throw new Error('Invalid public position dimensions.');
    const data=model.data;
    if([data.remaining,data.committed,data.roundBets,data.folded,data.pending,data.lastActedAt].some(a=>!Array.isArray(a)||a.length!==players)||data.remaining.some((v,p)=>!Number.isSafeInteger(v)||v<0||!Number.isSafeInteger(data.committed[p])||data.committed[p]<0||v+data.committed[p]!==config.stacks[p]))throw new Error('Public position chip accounting is inconsistent.');
    const known=new Set(board);
    this.priors=priors.map(range=>{
      if(!Array.isArray(range)||!range.length||range.length>1326)throw new Error('Provide a weighted private-card range for every player.');
      const seen=new Set<string>(),filtered:RangePriors[number]=[];
      for(const hand of range){validateCards(hand.cards);if(hand.cards.length!==2||!Number.isFinite(hand.weight)||hand.weight<0)throw new Error('Invalid range combo or weight.');const key=[...hand.cards].sort((a,b)=>a-b).join(',');if(seen.has(key))throw new Error('Duplicate range combo.');seen.add(key);if(hand.weight>0&&hand.cards.every(c=>!known.has(c)))filtered.push({cards:[...hand.cards],weight:hand.weight});}
      const total=filtered.reduce((s,h)=>s+h.weight,0);if(!(total>0)||!Number.isFinite(total))throw new Error('A range has no board-compatible weight.');return filtered.map(h=>({...h,weight:h.weight/total}));
    });
    if(players===2){
      const possible=this.priors.map((range,p)=>range.filter(h=>this.priors[1-p].some(other=>h.cards.every(c=>!other.cards.includes(c)))));
      if(possible.some(range=>!range.length))throw new Error('The ranges have no mutually compatible private deals.');
      this.priors=possible.map(range=>{const sum=range.reduce((s,h)=>s+h.weight,0);return range.map(h=>({...h,weight:h.weight/sum}));});
    }
    this.ranges=this.priors.map(range=>range.map(h=>{const[low,high]=masks(h.cards);return{...h,low,high};}));
    const eligible=config.stacks.flatMap((_,p)=>!data.folded[p]&&data.remaining[p]>0?[p]:[]);
    if(!eligible.includes(model.actor))throw new Error('The acting player cannot be folded or all-in.');
    this.targets=[model.actor,...eligible.filter(p=>p!==model.actor)];
    // Enumerating an updater's branches costs more per private deal. Bound
    // live range support before choosing it so broad ordinary-practice roots
    // retain the cheaper sampled path and can cover more distinct combos.
    this.externalAction=this.targets.every(p=>this.priors[p].length<=64);
    this.trainer=new OutcomeCfr(this.budget.seed,this.budget.maxInformationSets);this.rng=new Random(this.budget.seed^0x6a09e667);
    // Legal branching is independent of private cards and board ranks. Select
    // the lower-variance complete action traversal solely by public tree size.
    let visits=0;
    const preflight=(state:PositionState):boolean=>{if(++visits>512)return false;if(state.player<0)return true;for(const action of state.actions())if(!preflight(state.child(action)))return false;return true;};
    this.fullAction=preflight(this.publicState());
    if(players===2&&this.budget.maxInformationSets>=Math.max(...this.priors.map(r=>r.length)))this.vector=new RangeProfileCfr(this.model,this.priors,this.budget,this.publicState().state,this.valuation,this.started,this.fullAction);
    this.externalByTarget=this.priors.map((_,p)=>this.externalAction&&this.targets.includes(p));
    const candidates=this.targets.filter(p=>this.priors[p].length>64&&this.priors[p].length<=256);
    if(!this.vector&&!this.fullAction&&!this.externalAction&&candidates.length){
      this.forecast=forecastExternalWork(this.publicState(),candidates,{...forecastLimits,maxExternalVisits:Math.min(4096,forecastLimits.maxExternalVisits??4096),deadline:Math.min(this.started+this.budget.maxMs,forecastLimits.deadline??Infinity)});
      for(const p of this.forecast.externalEligible)if(this.forecast.playerWork[p]*this.priors[p].length<=8192)this.externalByTarget[p]=true;
    }
  }
  private sample(index:number):{state:PositionState;importance:number}|null{
    const actor=this.model.actor,root=this.ranges[actor][index],holes:number[][]=this.ranges.map(()=>[]),board=this.model.board.map(card);
    let[low,high]=masks(board);low|=root.low;high|=root.high;holes[actor]=root.cards;
    let importance=root.weight*this.ranges[actor].length;
    for(let p=0;p<this.ranges.length;p++)if(p!==actor){
      let mass=0;for(const hand of this.ranges[p])if(!(hand.low&low)&&!(hand.high&high))mass+=hand.weight;
      if(!(mass>0))return null;
      let choice=this.rng.next()*mass,selected:MaskHand|undefined;
      for(const hand of this.ranges[p])if(!(hand.low&low)&&!(hand.high&high)){selected=hand;choice-=hand.weight;if(choice<=0)break;}
      if(!selected)return null;holes[p]=selected.cards;low|=selected.low;high|=selected.high;importance*=mass;
    }
    const deck=Array.from({length:52},(_,i)=>i).filter(c=>c<32?!(low&(1<<c)):!(high&(1<<(c-32))));
    for(let i=0;i<5-board.length;i++){const j=i+this.rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
    const deal=new Deal(holes,[...board,...deck.slice(0,5-board.length)],false);
    return{state:new PositionState(new HoldemState(this.model.config,deal,this.model.data),this.model,this.valuation,(key,root)=>{if(!root){this.continuationSeen++;if(!this.trainer.nodes.get(key)?.sums.some(v=>v>0))this.continuationUnknown++;}},this.publicRoot,this.publicCache),importance};
  }
  step():boolean{
    if(this.vector)return this.vector.step();
    if(this.phase!=='running')return false;
    if(this.trainer.episodes>=this.budget.maxUpdates){this.phase='update-budget';return false;}
    if(performance.now()-this.started>=this.budget.maxMs){this.phase='time-budget';return false;}
    // Rotate each active updater once per cycle. Stratify the root range
    // separately within every updater's sequence, rather than starving other
    // players or coupling one updater to only a subset of root combos.
    const cycle=this.fullAction?1:this.targets.length;
    const target=this.targets[this.attempts%cycle];
    const index=Math.floor(this.attempts/cycle)%this.ranges[this.model.actor].length;
    this.attempts++;
    if(this.attempts>this.budget.maxUpdates*4){this.phase='resource-limit';this.message='Insufficient compatible joint-range sampling.';return false;}
    const sample=this.sample(index);if(!sample)return true;
    // Iteration-weighted LCFR on the private-deal sampler keeps the same
    // importance-correct estimators while reducing early-iteration bias.
    const weight=this.trainer.episodes+1,external=this.externalByTarget[target];
    try{if(this.fullAction)chanceCfrIteration(this.trainer,sample.state,this.priors.length,sample.importance,512,weight);else if(external)externalCfrIteration(this.trainer,sample.state,target,sample.importance,4096,weight,.1,this.started+this.budget.maxMs);else supportedOutcomeIteration(this.trainer,sample.state,target,{importance:sample.importance,iterationWeight:weight,deadline:this.started+this.budget.maxMs});if(!this.fullAction){if(external)this.externalUpdates++;else this.outcomeUpdates++;}}
    catch(error){if(error instanceof ExternalDeadline||error instanceof OutcomeDeadline){this.phase='time-budget';return false;}if(!(error instanceof ResourceLimitError))throw error;this.phase='resource-limit';this.message=error.message;return false;}
    return true;
  }
  runChunk(milliseconds=25):GeneralDiagnostics{const until=performance.now()+milliseconds;while(performance.now()<until&&this.step()){}return this.diagnostics();}
  policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):Omit<GeneralPolicyRow,'cards'|'weight'>{
    if(this.vector)return this.vector.policyAt(player,own,board,history,actions);
    const node=this.trainer.nodes.get(generalInformationKey(player,own,board,history));
    if(node&&node.actions.join('|')!==actions.join('|'))throw new Error('Policy observation has inconsistent legal actions.');
    const total=node?.sums.reduce((s,v)=>s+v,0)??0;
    return{actions:[...actions],frequencies:total?node!.sums.map(v=>v/total):actions.map(()=>1/actions.length),covered:total>0,updates:node?.visits??0,source:total?'trained-average':'uniform-untrained'};
  }
  rootPolicy(cards:readonly number[]):GeneralPolicyRow{
    const key=[...cards].sort((a,b)=>a-b).join(','),hand=this.priors[this.model.actor].find(h=>[...h.cards].sort((a,b)=>a-b).join(',')===key);
    if(!hand)throw new Error('Requested private cards are outside the declared acting range.');
    const sample=this.rootActions();return{cards:[...cards],weight:hand.weight,...this.policyAt(this.model.actor,cards,this.model.board.map(card),this.model.data.history,sample)};
  }
  private publicState():PositionState{
    // Betting actions depend only on public chips/history, not private cards.
    const board=this.model.board.map(card),used=new Set(board),holes:number[][]=[];
    for(let p=0;p<this.priors.length;p++){const available=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c));const own=available.slice(0,2);own.forEach(c=>used.add(c));holes.push(own);}
    const deck=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c));return new PositionState(new HoldemState(this.model.config,new Deal(holes,[...board,...deck.slice(0,5-board.length)],false),this.model.data),this.model,this.valuation);
  }
  rootActions():string[]{return[...this.publicState().actions()];}
  rootPolicies():GeneralPolicyRow[]{const actions=this.rootActions(),board=this.model.board.map(card);return this.priors[this.model.actor].map(h=>({cards:[...h.cards],weight:h.weight,...this.policyAt(this.model.actor,h.cards,board,this.model.data.history,actions)}));}
  diagnostics():GeneralDiagnostics{
    const actions=this.rootActions(),board=this.model.board.map(card);let count=0,mass=0;
    for(const h of this.priors[this.model.actor])if(this.policyAt(this.model.actor,h.cards,board,this.model.data.history,actions).covered){count++;mass+=h.weight;}
    return{engine:GENERAL_ENGINE,quality:'unmeasured',updates:this.vector?.passes??this.trainer.episodes,informationSets:this.vector?.informationSets??this.trainer.nodes.size,elapsedMs:Math.round(performance.now()-this.started),rootCovered:count,rootTotal:this.ranges[this.model.actor].length,rootCoverage:mass,phase:this.vector?.phase??this.phase,message:this.vector?.message??this.message,continuationFallbackRate:this.vector?.fallbackRate??(this.continuationSeen?this.continuationUnknown/this.continuationSeen:0),coverageBasis:this.vector?.coverageBasis??'sampled-visits',traversal:this.vector?.traversal??(this.fullAction?'full-action-chance-sampling':this.externalAction?'external-action-sampling':this.externalByTarget.some(Boolean)?'adaptive-action-sampling':'outcome-sampling'),samplingForecast:this.forecast,externalTargets:this.targets.filter(p=>this.externalByTarget[p]),samplingUpdates:{external:this.externalUpdates,outcome:this.outcomeUpdates},abstraction:'exact private cards and public observations; declared finite wager sizes'};
  }
}

import { card, cardText, handCategory, rankHand } from './cards';
import { Random } from './game';
import type { GameState } from './game';
import { Deal, HoldemState } from './holdem';
import { OutcomeCfr } from './outcome-cfr';
import type { OutcomeCheckpoint } from './outcome-cfr';
import { rangeMatrix, handClassFor } from '../domain/range';
import type { DecisionModel } from '../analysis/session-model';
import type { ComboStrategy, NodeStrategy } from './node-strategy';
import { actionDisplay } from './node-strategy';
import { ResourceLimitError } from './cfr';
import type { TerminalValuation } from './tournament-value';
import type { UtilityDescriptor } from '../analysis/objective';

import type { SessionSettings } from '../analysis/session-settings';
export { DEFAULT_SESSION_SETTINGS } from '../analysis/session-settings';
export type { SessionSettings } from '../analysis/session-settings';
export interface PriorHand { cards: number[]; weight: number }
export type RangePriors = PriorHand[][];
export interface SampledDecision {
  schema: 'riverlab.session-decision.v1'|'riverlab.session-decision.v2'; engine: 'outcome-cfr-abstract-v1' | 'range-vector-ts-cfr-v1'; model: DecisionModel;
  node: NodeStrategy; episodes: number; passes: number; informationSets: number; elapsedMs: number;
  samplesPerAction: number; minEffectiveSamples: number; maxStandardError: number | null;
  continuationFallbackRate: number; phase: 'sample-budget' | 'time-budget' | 'resource-limit' | 'target-reached' | 'iteration-budget';
  equilibriumQuality: 'unmeasured' | 'finite-river-tree'; rangeSource: 'uniform-preflop-and-action-propagation';
  exact?: { exploitability: number; iterations: number };
  utility?: UtilityDescriptor;
  settlementRules?:'contribution-tiers-v1'|'eligible-pots-v2';
}
interface Group { key: string; indices: number[]; mass: number }
export interface DecisionSolverOptions {
  integrateTerminalRoot?:boolean;
  initialPolicy?:(state:GameState)=>readonly number[];
  uncappedRaises?:boolean;
  sampleRootGroups?:boolean;
  trainingPlayer?:number;
  opponentPolicy?:(state:GameState)=>readonly number[];
  opponentCoverage?:(state:GameState)=>boolean;
}
export interface SampledTrainingCheckpoint {schema:'riverlab.sampled-training.v1';context:string;turns:number;passes:number;elapsedMs:number;trainer:OutcomeCheckpoint;representatives:{key:string;holes:number[][];board:number[]}[]}

export function initialPriors(players: number): RangePriors {
  const combos = rangeMatrix().flatMap(c => c.combos.map(pair => ({ cards: pair.map(card), weight: 1 / 1326 })));
  return Array.from({ length: players }, () => combos.map(c => ({ cards: [...c.cards], weight: c.weight })));
}
/** Public/own-card features only. Every earlier abstract observation and own action remains in the key. */
function feature(holes: readonly number[], board: readonly number[]): string {
  if (!board.length) return handClassFor(holes.map(cardText))!;
  const all = [...holes, ...board], category = handCategory(rankHand(all));
  const suitCounts = [0, 0, 0, 0]; all.forEach(c => suitCounts[c % 4]++);
  const boardSuits = [0, 0, 0, 0]; board.forEach(c => boardSuits[c % 4]++);
  const ranks = [...new Set(all.map(c => Math.floor(c / 4)))]; if (ranks.includes(12)) ranks.push(-1);
  let straight = 0; for (let start = -1; start <= 8; start++) straight = Math.max(straight, ranks.filter(r => r >= start && r < start + 5).length);
  const paired = board.length - new Set(board.map(c => Math.floor(c / 4))).size;
  const high = Math.max(...holes.map(c => Math.floor(c / 4))), over = holes.filter(c => Math.floor(c / 4) > Math.max(...board.map(b => Math.floor(b / 4)))).length;
  return [category, Math.max(...suitCounts), straight, paired, Math.max(...boardSuits), Math.floor(high / 3), over].join(',');
}
class AbstractState implements GameState {
  readonly player: number;
  constructor(readonly state: HoldemState, readonly model: DecisionModel, readonly settings: SessionSettings,readonly valuation?:TerminalValuation,readonly options:DecisionSolverOptions={}) { this.player = state.player; }
  actions(): readonly string[] {
    if (this.player < 0) return [];
    const root = this.state.data.history.length === this.model.data.history.length;
    const cap = this.state.data.street === this.model.data.street ? this.model.data.aggressions + this.settings.raiseCap : this.settings.raiseCap;
    const actions = this.state.actions().filter(a => this.options.uncappedRaises || !a.startsWith('r:') || this.state.data.aggressions < cap);
    if (root && !actions.includes(this.model.recordedAction)) {
      this.state.child(this.model.recordedAction); actions.push(this.model.recordedAction);
    }
    return actions;
  }
  child(action: string): AbstractState { return new AbstractState(this.state.child(action), this.model, this.settings,this.valuation,this.options); }
  informationKey(): string {
    const p = this.player, holes = this.state.deal.holes[p], rootBoard = this.model.board.map(card);
    const root = this.state.data.history.length === this.model.data.history.length;
    const rootCard = p === this.model.actor ? (rootBoard.length ? [...holes].sort((a,b)=>a-b).join(',') : handClassFor(holes.map(cardText))) : feature(holes, rootBoard);
    if (root) return `root:${rootCard}`;
    const memories = [feature(holes, rootBoard)];
    for (let s = Math.max(1, this.model.data.street + 1); s <= this.state.data.street; s++) memories.push(feature(holes, this.state.deal.visibleBoard(s)));
    return `abstract:${p}:${rootCard}:${memories.join('/')}:${this.state.data.history.slice(this.model.data.history.length).join(';')}`;
  }
  returns(): readonly number[] { return this.valuation?this.valuation.returns(this.state):this.state.returns(); }
}

export class MultiStreetDecisionSolver {
  readonly trainer: OutcomeCfr;
  readonly priors: RangePriors;
  readonly groups: Group[];
  readonly start = performance.now();
  readonly representatives = new Map<string, AbstractState>();
  private turns = 0;
  private fallback = 0;
  private evaluated = 0;
  private elapsedBefore=0;
  constructor(readonly model: DecisionModel, priors: RangePriors, readonly settings: SessionSettings,readonly valuation?:TerminalValuation,readonly options:DecisionSolverOptions={}) {
    const known = new Set(model.board.map(card));
    this.priors = priors.map(range => {
      const filtered = range.filter(h => h.weight > 0 && h.cards.every(c => !known.has(c))), total = filtered.reduce((s,h)=>s+h.weight,0);
      if (!total) throw new Error('A propagated player range has no board-compatible hands.');
      return filtered.map(h=>({cards:[...h.cards],weight:h.weight/total}));
    });
    const groups = new Map<string,Group>();
    this.priors[model.actor].forEach((h,i)=>{
      const key = model.board.length ? [...h.cards].sort((a,b)=>a-b).join(',') : handClassFor(h.cards.map(cardText))!;
      const group = groups.get(key) ?? {key,indices:[],mass:0}; group.indices.push(i);group.mass+=h.weight;groups.set(key,group);
    });
    this.groups=[...groups.values()]; this.trainer=new OutcomeCfr(settings.seed + model.cursor,settings.maxNodes,.6,options.initialPolicy);
  }
  get elapsedMs():number{return this.elapsedBefore+performance.now()-this.start;}
  private checkpointContext():string{
    if(Object.keys(this.options).length)throw new Error('Practice-specific training options are not checkpoint portable.');
    if(this.valuation&&!this.valuation.checkpointIdentity)throw new Error('The terminal valuation needs a stable checkpoint identity.');
    return JSON.stringify([this.model,this.settings,this.priors,this.valuation?.checkpointIdentity??'chip-ev',this.valuation?.descriptor,'eligible-pots-v2']);
  }
  checkpoint():SampledTrainingCheckpoint{return {schema:'riverlab.sampled-training.v1',context:this.checkpointContext(),turns:this.turns,passes:this.passes,elapsedMs:this.elapsedMs,trainer:this.trainer.checkpoint(),representatives:[...this.representatives].map(([key,s])=>({key,holes:s.state.deal.holes.map(h=>[...h]),board:[...s.state.deal.board]}))};}
  restore(value:SampledTrainingCheckpoint):void{
    if(value?.schema!=='riverlab.sampled-training.v1'||value.context!==this.checkpointContext()||!Number.isSafeInteger(value.turns)||value.turns<0||value.passes!==value.turns/this.groups.length||!Number.isFinite(value.elapsedMs)||value.elapsedMs<0||!Array.isArray(value.representatives)||value.representatives.length>this.groups.length)throw new Error('Incompatible sampled decision checkpoint.');
    const representatives=new Map<string,AbstractState>();
    for(const entry of value.representatives){
      const group=this.groups.find(g=>g.key===entry.key),cards=[...(entry.holes??[]).flat(),...(entry.board??[])];
      if(!group||representatives.has(entry.key)||entry.holes.length!==this.priors.length||entry.holes.some(h=>h.length!==2)||entry.board.length!==5||cards.some(c=>!Number.isInteger(c)||c<0||c>=52)||new Set(cards).size!==cards.length||this.model.board.some((c,i)=>entry.board[i]!==card(c))||!group.indices.some(i=>this.priors[this.model.actor][i].cards.every(c=>entry.holes[this.model.actor].includes(c))))throw new Error('Invalid sampled representative checkpoint.');
      representatives.set(entry.key,new AbstractState(new HoldemState(this.model.config,new Deal(entry.holes,entry.board,false),this.model.data),this.model,this.settings,this.valuation));
    }
    this.trainer.restore(value.trainer);this.representatives.clear();for(const [key,s]of representatives)this.representatives.set(key,s);this.turns=value.turns;this.elapsedBefore=value.elapsedMs-(performance.now()-this.start);
  }
  private sample(group: Group, rng: Random): { state: AbstractState; importance: number } | null {
    const p = this.model.actor, holes: number[][] = Array.from({length:this.priors.length},()=>[]), used = new Set(this.model.board.map(card));
    const ownIndex=group.indices[rng.choose(group.indices.map(i=>this.priors[p][i].weight/group.mass))];
    holes[p]=this.priors[p][ownIndex].cards; holes[p].forEach(c=>used.add(c));
    let importance=1;
    // Sequential weighted proposals are corrected by each remaining-range normalizer.
    for(let player=0;player<this.priors.length;player++) if(player!==p){
      const available=this.priors[player].filter(h=>h.cards.every(c=>!used.has(c)));
      const mass=available.reduce((s,h)=>s+h.weight,0);if(!mass)return null;
      const hand=available[rng.choose(available.map(h=>h.weight/mass))];holes[player]=hand.cards;hand.cards.forEach(c=>used.add(c));importance*=mass;
    }
    const deck=Array.from({length:52},(_,i)=>i).filter(c=>!used.has(c));
    for(let i=deck.length-1;i>0;i--){const j=rng.integer(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
    const board=[...this.model.board.map(card),...deck.slice(0,5-this.model.board.length)];
    const deal=new Deal(holes,board,false), state=new AbstractState(new HoldemState(this.model.config,deal,this.model.data),this.model,this.settings,this.valuation,this.options);
    this.representatives.set(group.key,state);
    return {state,importance};
  }
  /** One stratified root-hand update. Unobserved future boards are always freshly dealt. */
  step(): void {
    const group=this.groups[this.options.sampleRootGroups?this.trainer.rng.choose(this.groups.map(g=>g.mass)):this.turns%this.groups.length];
    for(let target=0;target<this.priors.length;target++) if((this.options.trainingPlayer===undefined||target===this.options.trainingPlayer)&&!this.model.data.folded[target]&&this.model.data.remaining[target]>0){
      const sample=this.sample(group,this.trainer.rng);
      if(sample)this.trainer.episode(sample.state,target,sample.importance*(this.options.sampleRootGroups?1:group.mass*this.groups.length),this.options.opponentPolicy,this.options.integrateTerminalRoot);
    }
    this.turns++;
  }
  get passes():number{return this.turns/this.groups.length;}
  /** Average root policy, including the trainer's initial policy for uncovered hands. No EV evaluation. */
  rootPolicy(cards:readonly number[]):{actions:string[];frequencies:number[];covered:boolean}{
    const representative=this.representatives.values().next().value;if(!representative)throw new Error('No root sampling coverage.');
    const key=this.model.board.length?[...cards].sort((a,b)=>a-b).join(','):handClassFor(cards.map(cardText));
    const node=this.trainer.nodes.get(`root:${key}`),actions=[...representative.actions()];
    const total=node?.sums.reduce((s,v)=>s+v,0)??0;
    return {actions,frequencies:total?node!.sums.map(v=>v/total):this.options.initialPolicy?[...this.options.initialPolicy(representative)]:actions.map(()=>1/actions.length),covered:total>0};
  }
  private rollout(root: AbstractState, action: string, rng: Random): number {
    let state=root.child(action),depth=0;
    while(state.player>=0){
      if(++depth>512)throw new ResourceLimitError('Evaluation exceeded 512 actions.');
      const fixedOpponent=this.options.opponentPolicy&&state.player!==this.options.trainingPlayer;
      this.evaluated++;if(!(fixedOpponent?this.options.opponentCoverage?.(state):this.trainer.hasCoverage(state)))this.fallback++;
      const policy=fixedOpponent?this.options.opponentPolicy!(state):this.trainer.policy(state);state=state.child(state.actions()[rng.choose(policy)]);
    }
    return state.returns()[this.model.actor];
  }
  result(phase: SampledDecision['phase']): SampledDecision {
    const rng=new Random(this.settings.seed+this.model.cursor+983_041),rows:ComboStrategy[]=[];
    this.fallback=0;this.evaluated=0;
    let minEffective=Infinity,maxError=0,first:AbstractState|undefined;
    for(const group of this.groups){
      const representative=this.representatives.get(group.key);if(!representative||!this.trainer.hasCoverage(representative))continue;
      first??=representative;
      const ids=representative.actions(),policy=this.trainer.policy(representative);
      let groupImportance=0,groupAttempts=0;
      const estimates=ids.map(id=>{
        let sw=0,sw2=0,swu=0,sw2u=0,sw2u2=0,count=0;
        for(let n=0;n<this.settings.evaluationSamples;n++){
          const sample=this.sample(group,rng);groupAttempts++;if(!sample)continue;
          const u=this.rollout(sample.state,id,rng),w=sample.importance;
          groupImportance+=w;
          sw+=w;sw2+=w*w;swu+=w*u;sw2u+=w*w*u;sw2u2+=w*w*u*u;count++;
        }
        const ev=sw?swu/sw:0,effective=sw2?sw*sw/sw2:0;
        const error=count>1&&sw>0?Math.sqrt(Math.max(0,sw2u2-2*ev*sw2u+ev*ev*sw2)/sw**2*count/(count-1)):null;
        minEffective=Math.min(minEffective,effective);if(error!==null)maxError=Math.max(maxError,error);
        return {id,ev,frequency:policy[ids.indexOf(id)],samples:count,standardError:error};
      });
      if(estimates.some(a=>!a.samples))continue;
      for(const i of group.indices){const h=this.priors[this.model.actor][i],cards=h.cards.map(cardText);rows.push({hand:cards.join(''),handClass:handClassFor(cards)!,probability:h.weight*groupImportance/Math.max(1,groupAttempts),trained:true,actions:estimates});}
    }
    const total=rows.reduce((s,r)=>s+r.probability,0);rows.forEach(r=>r.probability/=total||1);
    const state=first?.state;
    if(!state)throw new Error('No root information set received sufficient sampling coverage.');
    const node:NodeStrategy={path:[],player:this.model.actor,status:'decision',reachProbability:1,pot:state.pot,remaining:[...state.data.remaining],roundBets:[...state.data.roundBets],
      actions:first!.actions().map((a,i)=>actionDisplay(state,a,i)),rows,rangeCombos:this.priors[this.model.actor].map(h=>({hand:h.cards.map(cardText).join(''),handClass:handClassFor(h.cards.map(cardText))!}))};
    return {schema:this.valuation?.descriptor.objective==='icm'?'riverlab.session-decision.v2':'riverlab.session-decision.v1',engine:'outcome-cfr-abstract-v1',model:this.model,node,episodes:this.trainer.episodes,passes:this.passes,informationSets:this.trainer.nodes.size,
      elapsedMs:Math.round(this.elapsedMs),samplesPerAction:this.settings.evaluationSamples,minEffectiveSamples:Number.isFinite(minEffective)?minEffective:0,
      maxStandardError:maxError,continuationFallbackRate:this.evaluated?this.fallback/this.evaluated:0,phase,equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation',utility:this.valuation?.descriptor,settlementRules:'eligible-pots-v2'};
  }
}

/** Bayes update from the observed public action; folded-player ranges remain for card-removal/bunching. */
export function propagateRanges(priors:RangePriors,result:SampledDecision):RangePriors{
  const p=result.model.actor,action=result.model.recordedAction;
  if(result.engine==='outcome-cfr-abstract-v1'){
    const covered=new Set(result.node.rows.filter(r=>r.trained).map(r=>r.hand.match(/../g)!.map(card).sort((a,b)=>a-b).join(',')));
    if(result.node.rangeCombos?.some(r=>!covered.has(r.hand.match(/../g)!.map(card).sort((a,b)=>a-b).join(','))))throw new Error('Some root combos lack trained coverage. Downstream analysis cannot treat unknown frequencies as zero; increase the compute budget.');
  }
  const probabilities=new Map(result.node.rows.map(r=>[[...r.hand.match(/../g)!].map(card).sort((a,b)=>a-b).join(','),r.actions.find(a=>a.id===action)?.frequency??0]));
  const updated=priors.map(range=>range.map(h=>({cards:[...h.cards],weight:h.weight})));
  for(const hand of updated[p])hand.weight*=probabilities.get([...hand.cards].sort((a,b)=>a-b).join(','))??0;
  const total=updated[p].reduce((s,h)=>s+h.weight,0);
  if(!total)throw new Error('Observed action has no trained range support; downstream analysis cannot use an invented range.');
  updated[p].forEach(h=>h.weight/=total);return updated;
}

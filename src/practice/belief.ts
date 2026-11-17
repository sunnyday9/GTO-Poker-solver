import { initialPriors } from '../solver/session-solver';
import type { RangePriors } from '../solver/session-solver';
import type { DecisionModel } from '../analysis/session-model';
import { card } from '../solver/cards';
import { Deal,HoldemState } from '../solver/holdem';

export interface PublicBelief {
  schema:'riverlab.practice-belief.v1';cursor:number;history:string[];objective:'chip-ev'|'icm';weights:number[][];
}
export interface PublicAction { model:DecisionModel;action:string;seed:number }
export function validateBelief(value:PublicBelief,players:number,history:readonly string[],cursor:number,objective:PublicBelief['objective']):void{
  if(value?.schema!=='riverlab.practice-belief.v1'||!Number.isSafeInteger(value.cursor)||value.cursor<0||value.cursor!==cursor||value.objective!==objective||JSON.stringify(value.history)!==JSON.stringify(history)||!Array.isArray(value.weights)||value.weights.length!==players||value.weights.some(r=>!Array.isArray(r)||r.length!==1326||r.some(w=>!Number.isFinite(w)||w<0)||Math.abs(r.reduce((s,w)=>s+w,0)-1)>1e-8))throw new Error('Invalid public practice belief.');
}
export function beliefPriors(value:PublicBelief|undefined,players:number):RangePriors{
  const ranges=initialPriors(players);
  if(value)ranges.forEach((r,p)=>r.forEach((h,i)=>h.weight=value.weights[p][i]));
  return ranges;
}
/** Bayes weights use public-model action likelihoods, never an acting player's private-card policy row. */
export function conditionBelief(priors:RangePriors,model:DecisionModel,action:string,objective:PublicBelief['objective'],likelihood:(cards:readonly number[])=>number):PublicBelief{
  const known=new Set(model.board.map(card));
  const weights=priors.map((r,p)=>r.map(h=>h.cards.some(c=>known.has(c))?0:h.weight*(p===model.actor?likelihood(h.cards):1)));
  for(const r of weights){const total=r.reduce((s,w)=>s+w,0);if(!Number.isFinite(total)||total<=0||r.some(w=>!Number.isFinite(w)||w<0))throw new Error('Observed action has no public model range support.');for(let i=0;i<r.length;i++)r[i]/=total;}
  // Betting progression is public. An arbitrary compatible deal is enough to obtain street separators;
  // actual hidden cards and the actual future runout must not influence the posterior.
  const board=model.board.map(card),deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c));
  const holes=priors.map((_,p)=>deck.slice(p*2,p*2+2)),runout=[...board,...deck.slice(priors.length*2,priors.length*2+5-board.length)];
  const next=new HoldemState(model.config,new Deal(holes,runout,false),model.data).child(action);
  return {schema:'riverlab.practice-belief.v1',cursor:model.cursor+1,history:[...next.data.history],objective,weights};
}

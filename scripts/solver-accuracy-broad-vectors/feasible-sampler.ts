import {ConditionalSampler,type ConditionalPlan} from './conditional-sampler-v2';
import type {RangePriors} from '../../src/solver/session-solver';
import type {Random} from '../../src/solver/game';
export interface FeasiblePlan extends ConditionalPlan {feasibleCombos:number;selectionProbability:number}
/** Conditional Horvitz sampling AFTER the latent opponent/runout draw. */
export class FeasibleSampler extends ConditionalSampler{
 constructor(priors:RangePriors,known:readonly number[],rng:Random,readonly requestedBatch:number,deckSize=52,boardSize=5){super(priors,known,rng,Number.MAX_SAFE_INTEGER,deckSize,boardSize);if(!Number.isSafeInteger(requestedBatch)||requestedBatch<1)throw Error('Invalid feasible batch.');}
 override sample(target:number):FeasiblePlan{
  const full=super.sample(target),valid=full.weights.flatMap((w,i)=>w>0?[i]:[]),K=valid.length;
  if(!K)return{...full,indices:[full.indices[0]],own:[full.own[0]],weights:[0],feasibleCombos:0,selectionProbability:0};
  const B=Math.min(K,this.requestedBatch),selected:number[]=[],swaps=new Map<number,number>();
  if(B===K)selected.push(...valid);
  else for(let i=0;i<B;i++){const j=i+this.rng.integer(K-i),chosen=swaps.get(j)??j;swaps.set(j,swaps.get(i)??i);selected.push(valid[chosen]);}
  return{...full,indices:selected.map(i=>full.indices[i]),own:selected.map(i=>full.own[i]),weights:selected.map(i=>full.weights[i]*K/B),feasibleCombos:K,selectionProbability:B/K};
 }
}

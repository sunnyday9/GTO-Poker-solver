import {Random} from '../../src/solver/game';
import type {RangePriors} from '../../src/solver/session-solver';
export interface ConditionalPlan {target:number;indices:number[];own:RangePriors[number];holes:number[][];board:number[];weights:number[];privateImportance:number;chanceCorrection:number;zeroReason?:'opponent-support'|'updater-collisions'}
/** Prototype proposal. No actual player's private cards enter this API. */
export class ConditionalSampler{
 readonly ranges:RangePriors;
 constructor(priors:RangePriors,readonly known:readonly number[],readonly rng:Random,readonly batch:number,readonly deckSize=52,readonly boardSize=5){
  if(priors.length<2||priors.length>9||!Number.isSafeInteger(batch)||batch<1||!Number.isSafeInteger(deckSize)||deckSize<2*priors.length+boardSize||deckSize>52||!Number.isSafeInteger(boardSize)||boardSize<known.length||known.length!==new Set(known).size||known.some(c=>!Number.isInteger(c)||c<0||c>=deckSize))throw Error('Invalid conditional sampler dimensions.');
  this.ranges=priors.map(range=>{const seen=new Set<string>(),valid=range.filter(h=>{
   if(h.cards.length!==2||new Set(h.cards).size!==2||h.cards.some(c=>!Number.isInteger(c)||c<0||c>=deckSize)||!Number.isFinite(h.weight)||h.weight<=0)throw Error('Invalid conditional range.');
   const key=[...h.cards].sort((a,b)=>a-b).join(',');if(seen.has(key))throw Error('Duplicate conditional combo.');seen.add(key);return h.cards.every(c=>!known.includes(c));
  }),total=valid.reduce((s,h)=>s+h.weight,0);if(!(total>0)||!Number.isFinite(total))throw Error('No finite board-compatible range mass.');return valid.map(h=>{const weight=h.weight/total;if(!(weight>0))throw Error('Conditional range normalization underflow.');return{cards:[...h.cards],weight};});});
 }
 sample(target:number):ConditionalPlan{
  if(!Number.isInteger(target)||target<0||target>=this.ranges.length)throw Error('Invalid conditional updater.');
  const N=this.ranges[target].length,B=Math.min(this.batch,N),indices:number[]=[],swaps=new Map<number,number>();
  if(B===N)for(let i=0;i<N;i++)indices.push(i);
  else for(let i=0;i<B;i++){const j=i+this.rng.integer(N-i),chosen=swaps.get(j)??j;swaps.set(j,swaps.get(i)??i);indices.push(chosen);}
  const own=indices.map(i=>this.ranges[target][i]),holes=this.ranges.map(()=>[] as number[]),used=new Set(this.known);let privateImportance=1;
  for(let p=0;p<this.ranges.length;p++)if(p!==target){
   const available=this.ranges[p].filter(h=>h.cards.every(c=>!used.has(c))),mass=available.reduce((sum,h)=>sum+h.weight,0);
   if(!(mass>0))return{target,indices,own,holes,board:[...this.known],weights:indices.map(()=>0),privateImportance:0,chanceCorrection:0,zeroReason:'opponent-support'};
   let draw=this.rng.next()*mass,chosen=available.at(-1)!;for(const h of available){draw-=h.weight;if(draw<=0){chosen=h;break;}}
   holes[p]=[...chosen.cards];for(const c of chosen.cards)used.add(c);privateImportance*=mass;if(!(privateImportance>0)||!Number.isFinite(privateImportance))throw Error('Conditional private importance underflow/overflow.');
  }
  const deck=Array.from({length:this.deckSize},(_,c)=>c).filter(c=>!used.has(c)),M=deck.length,k=this.boardSize-this.known.length;let chanceCorrection=1;
  for(let i=0;i<k;i++){chanceCorrection*=(M-i)/(M-2-i);const j=i+this.rng.integer(M-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
  const board=[...this.known,...deck.slice(0,k)],blocked=new Set([...used,...board]),weights=own.map(h=>{if(h.cards.some(c=>blocked.has(c)))return 0;const weight=h.weight*privateImportance*chanceCorrection*N/B;if(!(weight>0))throw Error('Conditional row importance underflow.');return weight;});
  if(!Number.isFinite(chanceCorrection)||weights.some(w=>!Number.isFinite(w)))throw Error('Conditional chance importance overflow.');
  return{target,indices,own,holes,board,weights,privateImportance,chanceCorrection,zeroReason:weights.every(w=>w===0)?'updater-collisions':undefined};
 }
}

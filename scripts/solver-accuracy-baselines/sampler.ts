import {Deal} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {card,validateCards} from '../../src/solver/cards';
import type {RangePriors} from '../../src/solver/session-solver';
interface Hand {cards:number[];weight:number;low:number;high:number}
function masks(cards:readonly number[]):[number,number]{let low=0,high=0;for(const c of cards){if(c<32)low|=1<<c;else high|=1<<(c-32);}return[low,high];}
/** Same proposal as GeneralSolver's private-deal branch: stratified root
 * combo, sequential compatible opponents, then uniform unused runout. The
 * importance is unnormalized compatible prior mass, with a common global
 * compatibility constant. Null support is a zero draw, not a retry. */
export class PublicJointSampler {
 readonly ranges:Hand[][];readonly known:number[];
 constructor(priors:RangePriors,board:readonly string[],readonly rootActor:number,readonly rng:Random){
  this.known=board.map(card);const known=new Set(this.known);validateCards(this.known);
  this.ranges=priors.map(range=>{
   const seen=new Set<string>(),filtered:RangePriors[number]=[];
   for(const hand of range){validateCards(hand.cards);const key=[...hand.cards].sort((a,b)=>a-b).join(',');if(hand.cards.length!==2||!Number.isFinite(hand.weight)||hand.weight<0||seen.has(key))throw Error('Invalid baseline sampler range.');seen.add(key);if(hand.weight>0&&hand.cards.every(c=>!known.has(c)))filtered.push(hand);}
   const total=filtered.reduce((s,h)=>s+h.weight,0);if(!(total>0)||!Number.isFinite(total))throw Error('Empty baseline sampler range.');
   return filtered.map(h=>{const [low,high]=masks(h.cards);return{cards:[...h.cards],weight:h.weight/total,low,high};});
  });
  if(!Number.isInteger(rootActor)||rootActor<0||rootActor>=priors.length)throw Error('Invalid sampler root.');
 }
 sample(index:number):{deal:Deal;importance:number}|null{
  const root=this.ranges[this.rootActor][index];if(!root)throw Error('Invalid root stratum.');const holes:number[][]=this.ranges.map(()=>[]),board=[...this.known];let [low,high]=masks(board);low|=root.low;high|=root.high;holes[this.rootActor]=root.cards;
  let importance=root.weight*this.ranges[this.rootActor].length;
  for(let p=0;p<this.ranges.length;p++)if(p!==this.rootActor){
   let mass=0;for(const h of this.ranges[p])if(!(h.low&low)&&!(h.high&high))mass+=h.weight;if(!(mass>0))return null;
   let choice=this.rng.next()*mass,selected:Hand|undefined;
   for(const h of this.ranges[p])if(!(h.low&low)&&!(h.high&high)){selected=h;choice-=h.weight;if(choice<=0)break;}
   if(!selected)return null;holes[p]=selected.cards;low|=selected.low;high|=selected.high;importance*=mass;
  }
  const deck=Array.from({length:52},(_,i)=>i).filter(c=>c<32?!(low&(1<<c)):!(high&(1<<(c-32))));for(let i=0;i<5-board.length;i++){const j=i+this.rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
  if(!(importance>0)||!Number.isFinite(importance))throw Error('Invalid private proposal importance.');return{deal:new Deal(holes,[...board,...deck.slice(0,5-board.length)],false),importance};
 }
}

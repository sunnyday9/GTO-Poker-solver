import {canonicalBoard,validateCards} from '../../src/solver/cards';
import type {RangePriors} from '../../src/solver/session-solver';
const permutations:number[][]=[];
function enumerate(prefix:number[],rest:number[]){if(!rest.length)permutations.push(prefix);else for(const s of rest)enumerate([...prefix,s],rest.filter(v=>v!==s));}
enumerate([],[0,1,2,3]);
const pair=(a:number,b:number)=>Math.min(a,b)*52+Math.max(a,b);
/** Exact common input automorphisms, not an assumed suit-invariant range. */
export class SuitGroup{
 readonly permutations:readonly (readonly number[])[];
 readonly maps:readonly Int16Array[];
 constructor(priors:RangePriors,known:readonly number[],enabled=true){
  validateCards(known);if(![0,3,4,5].includes(known.length)||priors.length<2||priors.length>9)throw Error('Invalid suit-group input.');
  const ranges=priors.map(r=>{const result=new Map<number,number>();for(const h of r){validateCards(h.cards);if(h.cards.length!==2||h.cards.some(c=>known.includes(c))||!Number.isFinite(h.weight)||h.weight<=0)throw Error('Invalid suit-group prior.');const key=pair(h.cards[0],h.cards[1]);if(result.has(key))throw Error('Duplicate suit-group combo.');result.set(key,h.weight);}if(!result.size)throw Error('Empty suit-group prior.');return result;}),board=canonicalBoard(known),valid:number[][]=[];
  for(const p of enabled?permutations:[permutations[0]]){
   const map=(c:number)=>(c&~3)+p[c&3],mapped=canonicalBoard(known.map(map));if(mapped.some((c,i)=>c!==board[i]))continue;
   if(ranges.some(r=>{for(const[key,w]of r){const a=Math.floor(key/52),b=key%52;if(r.get(pair(map(a),map(b)))!==w)return true;}return false;}))continue;valid.push([...p]);
  }
  if(!valid.length)throw Error('Identity suit permutation was rejected.');this.permutations=valid;this.maps=valid.map(p=>Int16Array.from({length:52},(_,c)=>(c&~3)+p[c&3]));
 }
 /** Canonical exact card tuple under only the verified root group. */
 cards(own:readonly number[],visible:readonly number[]):{own:number[];board:number[]}{
  let best=Infinity,bestOwn:number[]|undefined,bestBoard:number[]|undefined;
  for(const map of this.maps){const a=map[own[0]],b=map[own[1]],hole=a<b?[a,b]:[b,a],board=canonicalBoard(visible.map(c=>map[c]));let token=1;for(const c of [...hole,...board])token=token*53+c+1;
   if(token<best){best=token;bestOwn=hole;bestBoard=board;}}
  return{own:bestOwn!,board:bestBoard!};
 }
 key(player:number,own:readonly number[],visible:readonly number[],history:readonly string[]):string{
  if(this.maps.length===1)return JSON.stringify([player,[...own].sort((a,b)=>a-b),canonicalBoard(visible),history]);
  const c=this.cards(own,visible);return JSON.stringify([player,c.own,c.board,history]);
 }
}

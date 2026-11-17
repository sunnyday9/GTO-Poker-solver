import {canonicalBoard} from '../../src/solver/cards';
import type {HoldemState} from '../../src/solver/holdem';
export interface ActorObservation{
 readonly player:number;readonly own:readonly number[];readonly board:readonly number[];readonly history:readonly string[];readonly actions:readonly string[];
 readonly remaining:readonly number[];readonly committed:readonly number[];readonly roundBets:readonly number[];readonly folded:readonly boolean[];
 readonly currentBet:number;readonly bigBlind:number;readonly button:number;
}
export interface PolicyFamily{readonly id:string;readonly options:readonly string[];probabilities(option:string,observation:ActorObservation):readonly number[]}
export function observe(state:HoldemState):ActorObservation{
 const p=state.player;if(p<0)throw Error('Terminal state has no actor observation.');
 return Object.freeze({player:p,own:state.deal.holes[p],board:Object.freeze([...state.deal.visibleBoard(state.data.street)]),history:state.data.history,actions:state.actions(),remaining:state.data.remaining,committed:state.data.committed,roundBets:state.data.roundBets,folded:state.data.folded,currentBet:state.data.currentBet,bigBlind:state.config.bigBlind,button:state.config.button});
}
export function checked(p:readonly number[],actions:readonly string[]):number[]{if(!actions.length||p.length!==actions.length||p.some(v=>!Number.isFinite(v)||v<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('Invalid actor-view continuation probabilities.');return[...p];}
function unitHash(text:string){let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return(h>>>0)/4294967296;}
/** Diagnostic complete policies, NOT a learned or verified blueprint.
 * Passive explicitly biases both check and call; no replica claim. */
export class DiagnosticFamily implements PolicyFamily{
 readonly options=Object.freeze(['uniform','fold','passive','raise']);readonly id:string;
 constructor(readonly mode:'stochastic'|'fixed-sampled',readonly seed=821){if(!['stochastic','fixed-sampled'].includes(mode)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid diagnostic policy identity.');this.id='diagnostic-uniform-bias5-v1:'+mode+':'+seed;}
 probabilities(option:string,o:ActorObservation):number[]{
  if(!this.options.includes(option)||!o.actions.length)throw Error('Unknown continuation option.');const w=o.actions.map(a=>(option==='fold'&&a==='fold')||(option==='passive'&&(a==='call'||a==='check'))||(option==='raise'&&a.startsWith('r:'))?5:1),sum=w.reduce((a,b)=>a+b,0),p=w.map(v=>v/sum);if(this.mode==='stochastic')return p;
  const u=unitHash(JSON.stringify([this.id,option,o.player,[...o.own].sort((a,b)=>a-b),canonicalBoard(o.board),o.history,o.actions,o.remaining,o.committed,o.roundBets,o.folded,o.currentBet,o.bigBlind,o.button]));let left=u,chosen=p.length-1;for(let i=0;i<p.length;i++){left-=p[i];if(left<0){chosen=i;break;}}return p.map((_,i)=>Number(i===chosen));
 }
}

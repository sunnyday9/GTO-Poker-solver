import type {BettingState,HoldemConfig} from '../../src/solver/holdem';
import {validateCards} from '../../src/solver/cards';
import {privateSignals} from '../solver-accuracy-continuation-foundation/features';

/** Explicit public DTO plus own/visible cards. No whole deal or game state. */
export interface Observation {player:number;own:readonly number[];board:readonly number[];history:readonly string[];actions:readonly string[];betting:BettingState}
export interface Slots {slots:string[];actual:string[];original:string[]}
const bucket=(v:number,bounds:readonly number[])=>bounds.findIndex(b=>v<=b)<0?bounds.length:bounds.findIndex(b=>v<=b);
export function semanticSlots(config:HoldemConfig,o:Observation):Slots{
 const d=o.betting,p=o.player,cap=d.remaining[p]+d.roundBets[p],minimum=Math.min(cap,Math.max(config.bigBlind,d.currentBet+d.lastFullRaise)),call=Math.min(d.remaining[p],Math.max(0,d.currentBet-d.roundBets[p])),pot=d.committed.reduce((a,b)=>a+b,0),seen=new Set<string>();
 const actual=[...o.actions].sort((a,b)=>{const rank=(s:string)=>s==='fold'?0:s==='check'?1:s==='call'?2:3;return rank(a)-rank(b)||(a.startsWith('r:')&&b.startsWith('r:')?Number(a.slice(2))-Number(b.slice(2)):0);});
 const labels=actual.map(a=>{
  if(seen.has(a))throw Error('Duplicate actual action');seen.add(a);
  if(a==='fold'||a==='check'||a==='call')return a;
  if(!/^r:\d+$/.test(a)||!Number.isSafeInteger(Number(a.slice(2))))throw Error('Invalid semantic raise');
  const to=Number(a.slice(2));if(to<=d.currentBet||to>cap)throw Error('Out-of-range semantic raise');
  if(to===minimum&&to===cap)return'raise:min-jam';if(to===minimum)return'raise:min';if(to===cap)return'raise:jam';
  return'raise:size'+bucket((to-d.currentBet)/Math.max(1,pot+call),[.1875,.375,.75,1.5,3,6]);
 });
 const counts=new Map<string,number>();for(const l of labels)counts.set(l,(counts.get(l)??0)+1);const at=new Map<string,number>(),slots=labels.map(l=>{if(counts.get(l)===1)return l;const n=at.get(l)??0;at.set(l,n+1);return l+':'+n;});
 if(new Set(slots).size!==actual.length||!actual.length)throw Error('Noninjective semantic action mapping');return{slots,actual,original:[...o.actions]};
}
export function lift(slots:Slots,probabilities:readonly number[]):number[]{
 if(slots.slots.length!==probabilities.length||probabilities.some(v=>!Number.isFinite(v)||v<0)||Math.abs(probabilities.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Invalid semantic distribution');
 return slots.original.map(a=>probabilities[slots.actual.indexOf(a)]);
}
/** Coarse remembered private signals, not equity or exact information. */
export function compactSignals(own:readonly number[],board:readonly number[]):number[][]{
 validateCards([...own,...board]);if(own.length!==2||![0,3,4,5].includes(board.length))throw Error('Invalid visible actor cards');
 return privateSignals(own,board).map((s,i)=>i===0?[Math.floor(s[0]/2)]:[s[0],Number(s[2]||s[3])]);
}
export function contextKey(config:HoldemConfig,o:Observation,slots:readonly string[],signals=compactSignals(o.own,o.board)):string{
 const d=o.betting,p=o.player,n=d.remaining.length,pot=Math.max(1,d.committed.reduce((a,b)=>a+b,0)),call=Math.min(d.remaining[p],Math.max(0,d.currentBet-d.roundBets[p])),active=d.remaining.filter((v,i)=>v>0&&!d.folded[i]).length,allIn=d.remaining.some((v,i)=>v===0&&!d.folded[i]),start=o.history.lastIndexOf('/')+1,ownDecisions=o.history.slice(start).filter(h=>h.startsWith(p+':')).length;
 // Own current-street decision count avoids visiting one merged row twice
 // along a path. Full public action order is deliberately discarded; this
 // remains an imperfect-recall approximation, not an exact information set.
 return JSON.stringify(['public-context-v1',n,(p-config.button+n)%n,o.board.length,signals,Math.min(4,active),Number(allIn),bucket(call/pot,[0,.125,.375,.75,1.5]),bucket(d.remaining[p]/pot,[.5,1.5,4,10]),Math.min(2,d.aggressions),ownDecisions,slots]);
}

import {card, cardText, canonicalBoard} from '../../src/solver/cards';
import type {BettingState, HoldemConfig} from '../../src/solver/holdem';
import type {Fixture, Hand, State} from '../solver-accuracy-root-index/reference-repair';
import {root} from '../solver-accuracy-root-index/reference-repair';
import type {PolicyReader, PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {PublicOwnTrace} from './public-trace';
import {responseKey} from './finite-responses';
import type {ResponseRow} from './finite-responses';

function betting(s:State):BettingState {
 const last=s.history.lastIndexOf('/');
 return {street:s.street,actor:s.actor,remaining:[...s.left],committed:[...s.paid],roundBets:[...s.bets],folded:[...s.folded],pending:[...s.pending],lastActedAt:[...s.acted],currentBet:s.current,lastFullRaise:s.raise,aggressions:s.history.slice(last+1).filter(a=>/^\d+:r:/.test(a)).length,history:[...s.history]};
}
/** Bridges independent reference DTOs to the public-only mixture interface.
 * The trace constructor/queries cross-check public betting against HoldemState.
 * The reference evaluator retains its independent rules and utility sources. */
export function finiteTrace(f:Fixture) {
 const config:HoldemConfig={stacks:[...f.stacks],button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,betSizes:[.5,1],maxAggressions:null,bettingRules:f.bettingRules};
 return new PublicOwnTrace(config,betting(root(f)),f.board.map(card));
}
export function referenceObservation(f:Fixture,s:State,h:Hand,actions:readonly string[]):PublicObservation {
 if(s.street!==3||s.actor<0)throw Error('Finite adapter requires a river decision');
 return {player:s.actor,own:h.cards.map(card),board:f.board.map(card),history:[...s.history],actions:[...actions],betting:betting(s)};
}
export class FiniteResponseReader implements PolicyReader {
 readonly player:number;
 readonly rootScope:string;
 #trace:PublicOwnTrace;
 #rows=new Map<string,{actions:readonly string[];frequencies:readonly number[]}>();
 constructor(trace:PublicOwnTrace,player:number,rows:readonly ResponseRow[]) {
  if(!Number.isInteger(player)||player<0||player>=trace.config.stacks.length||trace.rootBoard.length!==5)throw Error('Invalid finite response player/root');
  this.player=player;this.rootScope=trace.scopeKey;this.#trace=trace;
  for(const row of rows){
   const key=responseKey(row.history,row.own);
   if(this.#rows.has(key)||row.own.length!==2||row.frequencies.length!==row.actions.length||!row.actions.length||row.frequencies.some(p=>p!==0&&p!==1)||row.frequencies.reduce((s,p)=>s+p,0)!==1)throw Error('Invalid/duplicate deterministic response row');
   // Validate cards now; actual public actor/menu validation occurs at lookup.
   row.own.forEach(card);
   this.#rows.set(key,Object.freeze({actions:Object.freeze([...row.actions]),frequencies:Object.freeze([...row.frequencies])}));
  }
  Object.freeze(this);
 }
 policyAt():never {throw Error('Finite response requires own/public observation');}
 policyAtPublic(input:PublicObservation) {
  const o=this.#trace.trace(input).current;
  if(o.player!==this.player||JSON.stringify(canonicalBoard(o.board))!==JSON.stringify(this.#trace.rootBoard))throw Error('Response player/board mismatch');
  const row=this.#rows.get(responseKey(o.history,o.own.map(cardText)));
  if(!row||row.actions.length!==o.actions.length||row.actions.some((a,i)=>a!==o.actions[i]))throw Error('Response outside declared finite table/menu');
  return {frequencies:[...row.frequencies],covered:false,abstractCovered:false,source:'independent-finite-best-response'};
 }
}

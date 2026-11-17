import type {BettingState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {evaluateRiver,type Fixture,type State} from '../solver-accuracy-contested-betting/reference';
/** Public-only adapter. The independent oracle has its own wager/settlement
 * implementation; no production game transitions or hidden hands cross here. */
export function bettingData(s:State):BettingState{return{street:s.street,actor:s.actor,remaining:[...s.left],committed:[...s.paid],roundBets:[...s.bets],folded:[...s.folded],pending:[...s.pending],lastActedAt:[...s.acted],currentBet:s.current,lastFullRaise:s.raise,aggressions:s.history.slice(s.history.lastIndexOf('/')+1).filter(h=>/^\d+:r:\d+$/.test(h)).length,history:[...s.history]};}
export function evaluateFinite(f:Fixture,reader:PolicyReader){const board=f.board.map(card);return evaluateRiver(f,(s,h,actions)=>{const own=h.cards.map(card);return(reader.policyAtPublic?reader.policyAtPublic({player:s.actor,own,board,history:s.history,actions,betting:bettingData(s)}):reader.policyAt(s.actor,own,board,s.history,actions)).frequencies;},250000);}

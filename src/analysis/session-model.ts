import type { Hand, Street } from '../domain/types';
import { isDecision } from '../domain/types';
import { replay } from '../domain/replay';
import { card } from '../solver/cards';
import { Deal, HoldemState } from '../solver/holdem';
import type { BettingState, HoldemConfig } from '../solver/holdem';
import { handBlindLevel } from '../domain/blinds';

export interface DecisionModel {
  schema: 'riverlab.decision.v1'; cursor: number; street: Street; actor: number; actors: string[];
  board: string[]; config: HoldemConfig; data: BettingState; recordedAction: string;
}
export interface DecisionIssue { cursor: number; street: Street; error: string }
export function recordedAction(event: Hand['events'][number]): string {
  return event.kind === 'bet' ? `r:${event.amount}` : event.kind === 'raise' ? `r:${event.to}` : event.kind;
}
export function publicDeal(players: number, board: readonly string[]): Deal {
  const known = board.map(card), available = Array.from({ length: 52 }, (_, i) => i).filter(c => !known.includes(c));
  return new Deal(Array.from({ length: players }, (_, p) => available.slice(p * 2, p * 2 + 2)), [...known, ...available.slice(players * 2, players * 2 + 5 - known.length)], false);
}
/** Compiles only public prefixes. Hero/showdown cards and future board cards never enter a decision model. */
export function compileDecisions(hand: Hand): { decisions: DecisionModel[]; issues: DecisionIssue[] } {
  const players = [...hand.players].sort((a, b) => a.seat - b.seat), actors = players.map(p => p.name);
  // A dead button may occupy an empty seat. The preceding occupied seat has the same clockwise boundary.
  const seatedButton=players.findIndex(p=>p.seat===hand.button),beforeButton=players.findLastIndex(p=>p.seat<hand.button);
  const button=seatedButton>=0?seatedButton:beforeButton>=0?beforeButton:players.length-1;
  const first = hand.events.findIndex(isDecision);
  if (first < 0) return { decisions: [], issues: [] };
  const posts = hand.events.slice(0, first).filter(e => ['ante', 'small-blind', 'big-blind'].includes(e.kind)).map(e => ({ player: actors.indexOf(e.player!), amount: e.amount!, live: e.kind !== 'ante' }));
  const level=handBlindLevel(hand);
  const config: HoldemConfig = { stacks: players.map(p => p.startingStack), button, smallBlind: level.smallBlind, bigBlind: level.bigBlind, ante: 0, betSizes: [.5, 1], maxAggressions: null };
  const bigBlindPlayer=actors.indexOf(hand.events.slice(0,first).find(e=>e.kind==='big-blind')?.player??'');
  const decisions: DecisionModel[] = [], issues: DecisionIssue[] = [];
  let board: string[] = [], state = HoldemState.posted(config, publicDeal(players.length, []), posts,bigBlindPlayer>=0?bigBlindPlayer:undefined);
  for (let cursor = first; cursor < hand.events.length; cursor++) {
    const event = hand.events[cursor];
    if (event.kind === 'street') { board = [...event.cards!]; state = new HoldemState(config, publicDeal(players.length, board), state.data); continue; }
    if (!isDecision(event)) continue;
    try {
      const expected = replay(hand, cursor);
      if (state.player < 0 || actors[state.player] !== event.player || state.data.street !== ['preflop', 'flop', 'turn', 'river'].indexOf(event.street)) throw new Error('Recorded action order or street does not match legal NLH play.');
      if (players.some((p, i) => expected.players.find(r => r.name === p.name)?.stack !== state.data.remaining[i])) throw new Error('Recorded stacks do not match the solver state.');
      const action = recordedAction(event);
      const next = state.child(action);
      decisions.push({ schema: 'riverlab.decision.v1', cursor, street: event.street, actor: state.player, actors, board: [...board], config, data: structuredClone(state.data), recordedAction: action });
      state = next;
    } catch (error) {
      issues.push({ cursor, street: event.street, error: error instanceof Error ? error.message : String(error) });
      break;
    }
  }
  return { decisions, issues };
}

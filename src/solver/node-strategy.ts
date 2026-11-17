import { cardText } from './cards.ts';
import { CfrTrainer } from './cfr.ts';
import type { ChanceWorld, GameState } from './game.ts';
import { HoldemState } from './holdem.ts';
import { handClassFor } from '../domain/range.ts';

export interface SolvedAction { id: string; label: string; color: string }
export interface ComboStrategy {
  hand: string;
  handClass: string;
  probability: number;
  trained: boolean;
  actions: { id: string; frequency: number; ev: number; samples?: number; standardError?: number | null }[];
}
export interface NodeStrategy {
  path: string[];
  player: number;
  status: 'decision' | 'terminal' | 'unreachable';
  reachProbability: number;
  pot: number;
  remaining: number[];
  roundBets: number[];
  actions: SolvedAction[];
  rows: ComboStrategy[];
  rangeCombos?: { hand: string; handClass: string }[];
}

export function actionDisplay(state: HoldemState, id: string, index = 0): SolvedAction {
  if (id === 'check' || id === 'call') return { id, label: id === 'check' ? 'Check' : `Call ${state.callCost}`, color: '#35634b' };
  if (id === 'fold') return { id, label: 'Fold', color: '#34465c' };
  const target = Number(id.slice(2)), maximum = state.data.remaining[state.player] + state.data.roundBets[state.player];
  return { id, label: target === maximum ? `All-in ${target}` : `${state.data.currentBet === 0 ? 'Bet' : 'Raise to'} ${target}`,
    color: target === maximum ? '#785089' : ['#9c503a', '#ae6533', '#934253', '#6c547c'][index % 4] };
}

/** Public action likelihoods update the posterior; a responder never conditions on hidden opponent cards. */
export function strategyAtNode(worlds: readonly ChanceWorld[], trainer: CfrTrainer, path: readonly string[], maxVisits = 150_000): NodeStrategy {
  let belief = worlds.map(w => ({ ...w }));
  for (const action of path) {
    belief = belief.map(w => {
      const index = w.state.actions().indexOf(action);
      if (index < 0) throw new Error('This action path is not legal in the current solve.');
      return { state: w.state.child(action), probability: w.probability * trainer.averagePolicy(w.state)[index] };
    });
  }
  const state = belief[0]?.state;
  if (!(state instanceof HoldemState)) throw new Error('The web strategy view requires a Holdem game.');
  const mass = belief.reduce((sum, w) => sum + w.probability, 0);
  const result: NodeStrategy = { path: [...path], player: state.player, status: state.player < 0 ? 'terminal' : mass > 0 ? 'decision' : 'unreachable',
    reachProbability: mass, pot: state.pot, remaining: [...state.data.remaining], roundBets: [...state.data.roundBets],
    actions: state.actions().map((id, i) => actionDisplay(state, id, i)), rows: [] };
  if (result.status !== 'decision') return result;
  let visits = 0;
  const memo = new Map<GameState, readonly number[]>();
  const values = (s: GameState): readonly number[] => {
    if (++visits > maxVisits) throw new Error('Action-value evaluation limit reached; narrow the ranges or betting tree.');
    const cached = memo.get(s); if (cached) return cached;
    if (s.player < 0) return s.returns();
    const policy = trainer.averagePolicy(s), value = [0, 0];
    s.actions().forEach((a, i) => values(s.child(a)).forEach((v, p) => { value[p] += policy[i] * v; }));
    memo.set(s, value); return value;
  };
  const groups = new Map<string, ChanceWorld[]>();
  for (const world of belief) if (world.probability > 0) {
    const key = world.state.informationKey(), group = groups.get(key) ?? []; group.push(world); groups.set(key, group);
  }
  for (const group of groups.values()) {
    const s = group[0].state as HoldemState, weight = group.reduce((sum, w) => sum + w.probability, 0);
    const cards = s.deal.holes[s.player].map(cardText), policy = trainer.averagePolicy(s);
    result.rows.push({ hand: cards.join(''), handClass: handClassFor(cards)!, probability: weight / mass, trained: trainer.hasCoverage(s),
      actions: s.actions().map((id, i) => ({ id, frequency: policy[i], ev: group.reduce((sum, w) => sum + w.probability / weight * values(w.state.child(id))[s.player], 0) })) });
  }
  return result;
}

export interface AggregateStrategy {
  rows: ComboStrategy[];
  actions: { id: string; frequency: number; ev: number }[];
  strategyEv: number;
  probability: number;
}
export function aggregateStrategies(rows: readonly ComboStrategy[]): AggregateStrategy | null {
  const trained = rows.filter(r => r.trained && r.probability > 0), mass = trained.reduce((sum, r) => sum + r.probability, 0);
  if (!trained.length || !mass) return null;
  const actions = trained[0].actions.map((a, i) => ({ id: a.id,
    frequency: trained.reduce((sum, r) => sum + r.probability / mass * r.actions[i].frequency, 0),
    ev: trained.reduce((sum, r) => sum + r.probability / mass * r.actions[i].ev, 0) }));
  const strategyEv = trained.reduce((sum, r) => sum + r.probability / mass * r.actions.reduce((s, a) => s + a.frequency * a.ev, 0), 0);
  return { rows: trained, actions, strategyEv, probability: mass };
}

export function strategyGradient(actions: readonly SolvedAction[], strategy: AggregateStrategy | null): string | undefined {
  if (!strategy) return undefined;
  let start = 0;
  const stops = actions.flatMap((a, i) => {
    const previous = start; start += strategy.actions[i].frequency * 100;
    return start === previous ? [] : [`${a.color} ${previous}%`, `${a.color} ${start}%`];
  });
  return stops.length ? `linear-gradient(to right, ${stops.join(', ')})` : undefined;
}

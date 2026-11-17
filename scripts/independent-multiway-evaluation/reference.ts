import { digest, rankSeven } from '../independent-evaluation/river-reference';
import type { ProfileGame, ProfileTree } from '../independent-earlier-evaluation/contract';

export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export interface Position {
  id: string; players: number; street: Street; objective: 'chip-ev' | 'icm'; stackRegime: 'short' | 'deep';
  stacks: number[]; smallBlind: number; bigBlind: number; button: number; payouts: number[];
  holes: string[][]; boards: { cards: string[]; weight: number }[];
  prefix: 'unopened' | 'multiway-all-in'; prefixEvents?: string[]; notes: string;
}
export interface State {
  actor: number; street: number; remaining: number[]; committed: number[]; roundBets: number[];
  folded: boolean[]; pending: boolean[]; lastActedAt: (number | null)[];
  currentBet: number; lastFullRaise: number; aggressions: number; history: string[];
}
export interface Observation { state: State; hand: string; board: string[]; informationSet: string }
export interface Reference extends ProfileGame {
  position: Position; state: State; observations: Record<string, Observation>;
  worlds: { probability: number; root: ProfileTree; holes: string[]; board: string[] }[];
  terminals: { state: State; holes: string[]; board: string[]; stacks: number[]; utility: number[] }[];
}

export function settleMultiway(remaining: number[], committed: number[], folded: boolean[], strengths: number[], button: number) {
  const n = remaining.length, awards = Array(n).fill(0), pots: { amount: number; eligible: number[]; winners: number[]; refund: boolean }[] = [];
  let bottom = 0;
  for (const top of [...new Set(committed.filter(x => x > 0))].sort((a, b) => a - b)) {
    const contributors = committed.flatMap((x, i) => x >= top ? [i] : []), amount = (top - bottom) * contributors.length;
    const eligible = contributors.length === 1 ? contributors : contributors.filter(i => !folded[i]);
    if (!eligible.length) throw new Error('Pot has no eligible player.');
    const maximum = Math.max(...eligible.map(i => strengths[i]));
    const winners = eligible.filter(i => strengths[i] === maximum).sort((a, b) => (a - button - 1 + n) % n - (b - button - 1 + n) % n);
    winners.forEach((i, j) => { awards[i] += Math.floor(amount / winners.length) + Number(j < amount % winners.length); });
    pots.push({ amount, eligible, winners, refund: contributors.length === 1 }); bottom = top;
  }
  const stacks = remaining.map((x, i) => x + awards[i]);
  if (stacks.reduce((a, b) => a + b, 0) !== remaining.reduce((a, b) => a + b, 0) + committed.reduce((a, b) => a + b, 0)) throw new Error('Chip conservation failure.');
  const knockouts = stacks.flatMap((x, victim) => x === 0 ? [{ victim, winners: pots.filter(p => !p.refund && p.eligible.includes(victim)).at(-1)?.winners.filter(i => i !== victim) ?? [] }] : []);
  return { stacks, pots, knockouts };
}

/** Independent subset dynamic program. Simultaneous busts rank by original stack,
 * and equal original stacks split the occupied payout places. */
export function subsetPrizeEquity(stacks: readonly number[], payouts: readonly number[], original: readonly number[] = stacks) {
  const n = stacks.length;
  if (n < 2 || n > 9 || payouts.length !== n || original.length !== n || stacks.some(x => !Number.isSafeInteger(x) || x < 0) || !stacks.some(x => x > 0)
    || payouts.some((x, i) => !Number.isFinite(x) || x < 0 || (i > 0 && x > payouts[i - 1]))) throw new Error('Invalid ICM inputs.');
  const alive = stacks.flatMap((x, i) => x > 0 ? [i] : []), bust = stacks.flatMap((x, i) => x === 0 ? [i] : []).sort((a, b) => original[b] - original[a]), result = Array(n).fill(0);
  const mass = new Map<number, number>([[0, 1]]);
  for (let mask = 0; mask < 1 << alive.length; mask++) {
    const probability = mass.get(mask) ?? 0, place = alive.filter((_, i) => mask & 1 << i).length;
    if (!probability || place === alive.length) continue;
    const total = alive.reduce((sum, p, i) => sum + (mask & 1 << i ? 0 : stacks[p]), 0);
    alive.forEach((p, i) => { if (!(mask & 1 << i)) { const q = probability * stacks[p] / total; result[p] += q * payouts[place]; const next = mask | 1 << i; mass.set(next, (mass.get(next) ?? 0) + q); } });
  }
  for (let start = 0; start < bust.length;) {
    let end = start + 1; while (end < bust.length && original[bust[end]] === original[bust[start]]) end++;
    const prize = payouts.slice(alive.length + start, alive.length + end).reduce((a, b) => a + b, 0) / (end - start);
    for (let i = start; i < end; i++) result[bust[i]] = prize; start = end;
  }
  return result;
}

function advance(p: Position, state: State, after: number): State {
  const s = structuredClone(state), alive = s.folded.flatMap((x, i) => x ? [] : [i]), active = alive.filter(i => s.remaining[i] > 0);
  if (alive.length <= 1 || !active.length) { s.actor = -1; return s; }
  s.pending = s.pending.map((x, i) => x && !s.folded[i] && s.remaining[i] > 0);
  if (active.length === 1) {
    const i = active[0], other = Math.max(0, ...alive.filter(j => j !== i).map(j => s.roundBets[j]));
    s.currentBet = other; s.pending[i] = s.roundBets[i] < other;
    if (!s.pending[i]) { s.actor = -1; return s; }
  }
  if (!s.pending.some(Boolean)) {
    if (s.street === 3) { s.actor = -1; return s; }
    s.street++; s.roundBets.fill(0); s.currentBet = 0; s.lastFullRaise = p.bigBlind; s.lastActedAt.fill(null); s.aggressions = 0;
    s.pending = s.folded.map((x, i) => !x && s.remaining[i] > 0); s.history.push('/'); return advance(p, s, p.button);
  }
  for (let k = 1; k <= p.players; k++) { const i = (after + k) % p.players; if (s.pending[i]) { s.actor = i; return s; } }
  throw new Error('No pending actor.');
}
export function legalActions(p: Position, s: State) {
  if (s.actor < 0) return [];
  const i = s.actor, call = Math.min(s.remaining[i], Math.max(0, s.currentBet - s.roundBets[i])), actions = call ? ['fold', 'call'] : ['check'];
  const active = s.remaining.filter((x, j) => x > 0 && !s.folded[j]).length, maximum = s.remaining[i] + s.roundBets[i], at = s.lastActedAt[i];
  if (active >= 2 && maximum > s.currentBet && (at === null || s.currentBet - at >= s.lastFullRaise)) {
    const minimum = Math.max(p.bigBlind, s.currentBet + s.lastFullRaise), pot = s.committed.reduce((a, b) => a + b, 0);
    const sizes = new Set([Math.min(minimum, maximum), maximum, ...[0.5, 1].map(f => Math.min(maximum, Math.max(minimum, s.currentBet + Math.round((pot + call) * f))))]);
    actions.push(...[...sizes].sort((a, b) => a - b).filter(x => x > s.currentBet).map(x => `r:${x}`));
  }
  return actions;
}
export function act(p: Position, state: State, action: string): State {
  const s = structuredClone(state), i = s.actor;
  // Prefix permits any legal integer raise, while finite continuation uses declared sizing abstraction.
  const all = legalActions(p, s), max = s.remaining[i] + s.roundBets[i], target = /^r:\d+$/.test(action) ? Number(action.slice(2)) : 0;
  const arbitraryRaise = target && all.some(x => x.startsWith('r:')) && target > s.currentBet && target <= max && (target === max || target >= Math.max(p.bigBlind, s.currentBet + s.lastFullRaise));
  if (!all.includes(action) && !arbitraryRaise) throw new Error(`Illegal action ${i}:${action}`);
  s.history.push(`${i}:${action}`); s.pending[i] = false;
  let paid = 0;
  if (action === 'fold') s.folded[i] = true;
  if (action === 'call') paid = Math.min(s.remaining[i], s.currentBet - s.roundBets[i]);
  if (target) {
    paid = target - s.roundBets[i]; const increment = target - s.currentBet; s.currentBet = target; s.aggressions++;
    if (increment >= s.lastFullRaise) s.lastFullRaise = increment;
    s.pending = s.pending.map((_, j) => j !== i && !s.folded[j] && s.remaining[j] > 0);
  }
  s.remaining[i] -= paid; s.committed[i] += paid; s.roundBets[i] += paid; s.lastActedAt[i] = s.currentBet;
  return advance(p, s, i);
}
export function prefixState(p: Position) {
  const n = p.players, s: State = { actor: -1, street: 0, remaining: [...p.stacks], committed: Array(n).fill(0), roundBets: Array(n).fill(0), folded: Array(n).fill(false), pending: Array(n).fill(true), lastActedAt: Array(n).fill(null), currentBet: p.bigBlind, lastFullRaise: p.bigBlind, aggressions: 0, history: [] };
  for (const [seat, amount] of [[(p.button + 1) % n, p.smallBlind], [(p.button + 2) % n, p.bigBlind]]) { const paid = Math.min(amount, s.remaining[seat]); s.remaining[seat] -= paid; s.committed[seat] += paid; s.roundBets[seat] += paid; }
  let state = advance(p, s, (p.button + 2) % n), street = ['preflop', 'flop', 'turn', 'river'].indexOf(p.street);
  while (state.street < street && state.actor >= 0) state = act(p, state, legalActions(p, state).includes('call') ? 'call' : 'check');
  if (p.prefixEvents) { for (const event of p.prefixEvents) { const split = event.indexOf(':'); if (state.actor !== Number(event.slice(0, split))) throw new Error('Illegal prefix actor.'); state = act(p, state, event.slice(split + 1)); } }
  else if (p.prefix === 'multiway-all-in') {
    // Fixed public prefix: first actor shoves, intervening seats call all-in,
    // leaving the last two responders' entire counterfactual response profile.
    const first = state.actor; state = act(p, state, `r:${state.remaining[first] + state.roundBets[first]}`);
    while (state.actor >= 0 && state.remaining.filter((x, i) => x > 0 && !state.folded[i]).length > 2) state = act(p, state, 'call');
  }
  return state;
}
export function informationSet(p: Position, s: State, hand: string, board: string[]) { return JSON.stringify([p.id, s.actor, hand.match(/../g)!.sort(), board.slice(0, [0, 3, 4, 5][s.street]), s.history]); }
export function compileMultiway(p: Position, nodeLimit = 12000): Reference {
  const validCard = (x: string) => /^[2-9TJQKA][cdhs]$/.test(x);
  if (!Number.isInteger(p.players) || p.players < 2 || p.players > 9 || p.stacks.length !== p.players || p.payouts.length !== p.players
    || p.stacks.some(x => !Number.isSafeInteger(x) || x <= 0) || !Number.isSafeInteger(p.stacks.reduce((a, b) => a + b, 0))
    || !Number.isInteger(p.button) || p.button < 0 || p.button >= p.players || !Number.isSafeInteger(p.smallBlind) || p.smallBlind <= 0 || !Number.isSafeInteger(p.bigBlind) || p.bigBlind < p.smallBlind
    || !['preflop', 'flop', 'turn', 'river'].includes(p.street) || !['chip-ev', 'icm'].includes(p.objective)
    || !p.holes.length || !p.boards.length || p.holes.some(world => world.length !== p.players || world.some(h => h.length !== 4 || !h.match(/../g)!.every(validCard)) || new Set(world.flatMap(h => h.match(/../g)!)).size !== p.players * 2)
    || p.boards.some(b => b.cards.length !== 5 || !b.cards.every(validCard) || new Set(b.cards).size !== 5 || !Number.isFinite(b.weight) || b.weight <= 0)) throw new Error('Invalid multiway fixture.');
  const state = prefixState(p), initial = subsetPrizeEquity(p.stacks, p.payouts), observations: Reference['observations'] = {}, terminals: Reference['terminals'] = [];
  let nodes = 0;
  const tree = (s: State, holes: string[], board: string[]): ProfileTree => {
    if (++nodes > nodeLimit) throw new Error(`reference-node-limit:${nodeLimit}:complete counterfactual continuation unavailable`);
    if (s.actor < 0) {
      const stacks = settleMultiway(s.remaining, s.committed, s.folded, holes.map(h => rankSeven([...h.match(/../g)!, ...board])), p.button).stacks;
      const utility = p.objective === 'chip-ev' ? stacks.map((x, i) => x - p.stacks[i]) : subsetPrizeEquity(stacks, p.payouts, p.stacks).map((x, i) => x - initial[i]);
      terminals.push({ state: s, holes, board, stacks, utility }); return { utility };
    }
    const key = informationSet(p, s, holes[s.actor], board);
    observations[key] = { state: s, hand: holes[s.actor], board: board.slice(0, [0, 3, 4, 5][s.street]), informationSet: key };
    return { actor: s.actor, informationSet: key, actions: Object.fromEntries(legalActions(p, s).map(action => [action, tree(act(p, s, action), holes, board)])) };
  };
  const boards = p.boards, worlds = p.holes.flatMap(holes => boards.filter(b => new Set([...holes.flatMap(h => h.match(/../g)!), ...b.cards]).size === p.players * 2 + 5).map(b => ({ probability: b.weight, holes, board: b.cards, root: tree(state, holes, b.cards) })));
  const mass = worlds.reduce((a, b) => a + b.probability, 0); if (!mass) throw new Error('No compatible joint support.'); worlds.forEach(w => { w.probability /= mass; });
  const base = { gameHash: digest(p), complete: true, players: p.players, objective: p.objective, units: p.objective === 'chip-ev' ? 'chips' as const : 'prize-units' as const,
    baseline: p.objective === 'chip-ev' ? 'final-stack-minus-original-hand-starting-stack' : 'final-one-hand-prize-equity-minus-initial-prize-equity', scales: p.objective === 'chip-ev' ? p.stacks.map(() => state.committed.reduce((a, b) => a + b, 0)) : initial,
    startingPot: state.committed.reduce((a, b) => a + b, 0), measurement: profileMeasurement(state),
    position: p, state, observations, worlds, terminals };
  return { ...base, referenceHash: digest(base) };
}



export function profileMeasurement(state: State): ProfileGame['measurement'] { return state.remaining.every((chips, i) => chips > 0 && !state.folded[i]) ? 'complete-finite-profile' : 'conditional-to-fixed-public-all-in-prefix'; }


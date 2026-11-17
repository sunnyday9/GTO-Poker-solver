// Independent reference implementation. Do not import src/solver or src/domain.
import { createHash } from 'node:crypto';
import type { FiniteGame, Tree } from './contract';

export interface RiverInput {
  schema: 'riverlab.river.v1'; board: string[]; pot: number; stacks: number[]; button: number;
  smallBlind: number; bigBlind: number; betSizes: number[]; maxAggressions: number;
  ranges: [{ hand: string; weight: number }[], { hand: string; weight: number }[]];
}
export const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const ranks = '23456789TJQKA', suits = 'cdhs';
const deck = [...ranks].flatMap(rank => [...suits].map(suit => rank + suit));
export const canonicalHand = (hand: string) => [hand.slice(0, 2), hand.slice(2)].sort().join('');
const combinations = <T>(items: T[], count: number): T[][] => {
  if (!count) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), count - 1).map(rest => [item, ...rest]));
};
/** Lexicographic category/kickers, independently enumerating all 21 five-card subsets. */
export function rankSeven(cards: string[]): number {
  if (cards.length !== 7 || new Set(cards).size !== 7 || cards.some(card => !deck.includes(card))) throw new Error('Invalid seven-card holding.');
  const rankFive = (five: string[]) => {
    const values = five.map(card => ranks.indexOf(card[0]) + 2).sort((a, b) => b - a);
    const counts = [...new Set(values)].map(value => [values.filter(v => v === value).length, value]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
    const flush = five.every(card => card[1] === five[0][1]);
    const unique = [...new Set(values)], straight = unique.length === 5 && (unique[0] - unique[4] === 4 ? unique[0] : unique.join(',') === '14,5,4,3,2' ? 5 : 0);
    let category: number, kickers: number[];
    if (flush && straight) { category = 8; kickers = [straight]; }
    else if (counts[0][0] === 4) { category = 7; kickers = counts.map(c => c[1]); }
    else if (counts[0][0] === 3 && counts[1][0] === 2) { category = 6; kickers = counts.map(c => c[1]); }
    else if (flush) { category = 5; kickers = values; }
    else if (straight) { category = 4; kickers = [straight]; }
    else if (counts[0][0] === 3) { category = 3; kickers = counts.map(c => c[1]); }
    else if (counts[0][0] === 2 && counts[1][0] === 2) { category = 2; kickers = counts.map(c => c[1]); }
    else if (counts[0][0] === 2) { category = 1; kickers = counts.map(c => c[1]); }
    else { category = 0; kickers = values; }
    return [category, ...kickers, ...Array(5 - kickers.length).fill(0)].reduce((score, value) => score * 15 + value, 0);
  };
  return Math.max(...combinations(cards, 5).map(rankFive));
}
export function expandRange(entries: { hand: string; weight: number }[], board: string[]) {
  const result: { hand: string; cards: string[]; weight: number }[] = [], seen = new Set<string>();
  for (const entry of entries) {
    if (!(entry.weight > 0 && entry.weight <= 1)) throw new Error('Invalid range weight.');
    let pairs: string[][];
    if (entry.hand === 'ALL') pairs = combinations(deck, 2);
    else if (/^[2-9TJQKA][cdhs][2-9TJQKA][cdhs]$/.test(entry.hand)) pairs = [[entry.hand.slice(0, 2), entry.hand.slice(2)]];
    else if (/^[2-9TJQKA]{2}[so]?$/.test(entry.hand)) pairs = combinations(deck, 2).filter(([a, b]) => {
      const target = entry.hand;
      return [a[0], b[0]].sort().join('') === target.slice(0, 2).split('').sort().join('')
        && (target[2] === 's' ? a[1] === b[1] : target[2] === 'o' ? a[1] !== b[1] : true);
    });
    else throw new Error('Unknown range notation.');
    for (const cards of pairs) {
      if (cards[0] === cards[1]) throw new Error('Duplicate hole card.');
      if (cards.some(card => board.includes(card))) continue;
      const hand = canonicalHand(cards.join(''));
      if (seen.has(hand)) throw new Error('Overlapping range entries.');
      seen.add(hand); result.push({ hand, cards, weight: entry.weight });
    }
  }
  if (!result.length) throw new Error('Empty board-compatible range.');
  return result;
}

export interface PublicRiverNode { actor: number; paid: number[]; pending: boolean[]; folded: boolean[]; lastRaise: number; aggressions: number; path: string[] }
export const informationSet = (path: string[], actor: number, hand: string) => JSON.stringify([path, actor, canonicalHand(hand)]);
export function riverActions(input: RiverInput, state: PublicRiverNode): string[] {
  if (state.actor < 0) return [];
  const actor = state.actor, high = Math.max(...state.paid), remaining = input.stacks[actor] - state.paid[actor];
  const call = Math.min(remaining, high - state.paid[actor]), actions = call ? ['fold', 'call'] : ['check'];
  if (state.aggressions >= input.maxAggressions || input.stacks.some((stack, i) => stack === state.paid[i]) || input.stacks[actor] <= high) return actions;
  const minimum = Math.max(input.bigBlind, high + state.lastRaise), maximum = input.stacks[actor];
  const pot = input.pot + state.paid.reduce((a, b) => a + b, 0);
  const amounts = new Set([Math.min(minimum, maximum), maximum, ...input.betSizes.map(fraction => Math.min(maximum, Math.max(minimum, high + Math.floor((pot + call) * fraction + 0.5))))]);
  return [...actions, ...[...amounts].filter(amount => amount > high).sort((a, b) => a - b).map(amount => `r:${amount}`)];
}
export function riverChild(input: RiverInput, state: PublicRiverNode, action: string): PublicRiverNode {
  if (!riverActions(input, state).includes(action)) throw new Error('Independent tree rejected an illegal action.');
  const next = structuredClone(state), actor = state.actor, other = 1 - actor, high = Math.max(...state.paid);
  next.path.push(action); next.pending[actor] = false;
  if (action === 'fold') next.folded[actor] = true;
  else if (action === 'call') next.paid[actor] += Math.min(input.stacks[actor] - next.paid[actor], high - next.paid[actor]);
  else if (action.startsWith('r:')) {
    const target = Number(action.slice(2)); next.paid[actor] = target;
    if (target - high >= next.lastRaise) next.lastRaise = target - high;
    next.aggressions++; next.pending[other] = input.stacks[other] > next.paid[other];
  }
  if (next.folded.some(Boolean)) next.actor = -1;
  else {
    next.pending = next.pending.map((pending, i) => pending && input.stacks[i] > next.paid[i]);
    const active = input.stacks.flatMap((stack, i) => stack > next.paid[i] ? [i] : []);
    if (active.length === 1) next.pending[active[0]] = next.paid[active[0]] < next.paid[1 - active[0]];
    next.actor = next.pending[other] ? other : next.pending[actor] ? actor : -1;
  }
  return next;
}
/** Chips remain integral; only the equal initial-pot utility baseline may be fractional. */
export function settleRiver(input: RiverInput, state: PublicRiverNode, strength: number[]): { stacks: number[]; utility: number[] } {
  if (state.actor >= 0) throw new Error('Cannot settle an active decision.');
  const stacks = input.stacks.map((stack, i) => stack - state.paid[i]);
  const total = input.pot + state.paid.reduce((a, b) => a + b, 0);
  const alive = [0, 1].filter(player => !state.folded[player]);
  if (alive.length === 1) stacks[alive[0]] += total;
  else {
    const matched = Math.min(...state.paid), contested = input.pot + matched * 2;
    state.paid.forEach((paid, player) => { stacks[player] += paid - matched; });
    const best = Math.max(...strength), winners = alive.filter(player => strength[player] === best)
      .sort((a, b) => (a - input.button - 1 + 2) % 2 - (b - input.button - 1 + 2) % 2);
    winners.forEach((player, i) => { stacks[player] += Math.floor(contested / winners.length) + (i < contested % winners.length ? 1 : 0); });
  }
  if (!stacks.every(Number.isSafeInteger) || stacks.reduce((a, b) => a + b, 0) !== input.stacks.reduce((a, b) => a + b, input.pot)) throw new Error('Independent settlement violated integer-chip conservation.');
  return { stacks, utility: stacks.map((stack, player) => stack - input.stacks[player] - input.pot / 2) };
}
export function compileRiver(input: RiverInput): { game: FiniteGame; publicNodes: PublicRiverNode[]; ranges: ReturnType<typeof expandRange>[]; referenceHash: string } {
  if (input.schema !== 'riverlab.river.v1' || input.ranges.length !== 2 || input.stacks.length !== 2 || input.board.length !== 5 || new Set(input.board).size !== 5 || input.board.some(card => !deck.includes(card))
    || input.stacks.some(stack => !Number.isSafeInteger(stack) || stack <= 0) || !Number.isSafeInteger(input.pot) || input.pot <= 0
    || !Number.isSafeInteger(input.stacks.reduce((a, b) => a + b, input.pot))
    || !Number.isSafeInteger(input.smallBlind) || input.smallBlind <= 0 || !Number.isSafeInteger(input.bigBlind) || input.bigBlind < input.smallBlind
    || !input.betSizes.length || input.betSizes.some(size => !Number.isFinite(size) || size <= 0 || size > 100)
    || !Number.isInteger(input.maxAggressions) || input.maxAggressions < 1 || input.maxAggressions > 3 || ![0, 1].includes(input.button)) throw new Error('Unsupported independent river input.');
  const ranges = input.ranges.map(range => expandRange(range, input.board));
  const initial: PublicRiverNode = { actor: 1 - input.button, paid: [0, 0], pending: [true, true], folded: [false, false], lastRaise: input.bigBlind, aggressions: 0, path: [] };
  const publicNodes: PublicRiverNode[] = [];
  const register = (state: PublicRiverNode) => {
    publicNodes.push(state);
    if (publicNodes.length > 4096) throw new Error('Independent public-tree resource limit exceeded.');
    for (const action of riverActions(input, state)) register(riverChild(input, state, action));
  };
  register(initial);
  const worlds: FiniteGame['worlds'] = [];
  const ranked = ranges.map(range => new Map(range.map(combo => [combo.hand, rankSeven([...combo.cards, ...input.board])])));
  for (const first of ranges[0]) for (const second of ranges[1]) {
    if (first.cards.some(card => second.cards.includes(card))) continue;
    if ((worlds.length + 1) * publicNodes.length > 300_000) throw new Error('Independent world/tree resource limit exceeded.');
    const holes = [first.hand, second.hand], strength = holes.map((hand, player) => ranked[player].get(hand)!);
    const build = (state: PublicRiverNode): Tree => state.actor < 0 ? { utility: settleRiver(input, state, strength).utility }
      : { actor: state.actor, informationSet: informationSet(state.path, state.actor, holes[state.actor]),
        actions: Object.fromEntries(riverActions(input, state).map(action => [action, build(riverChild(input, state, action))])) };
    worlds.push({ probability: first.weight * second.weight, root: build(initial) });
  }
  const total = worlds.reduce((sum, world) => sum + world.probability, 0);
  if (!total) throw new Error('No compatible joint worlds.');
  worlds.forEach(world => { world.probability /= total; });
  const game: FiniteGame = { schema: 'independent.finite-game.v1', players: 2, gameHash: digest(input), objective: 'chip-ev', units: 'chips',
    baseline: 'final-stack-minus-starting-stack-minus-equal-initial-pot-share', scale: input.pot, worlds };
  return { game, publicNodes, ranges, referenceHash: digest(game) };
}

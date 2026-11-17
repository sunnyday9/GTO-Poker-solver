const RANKS = '23456789TJQKA';
const SUITS = 'cdhs';

export function card(text: string): number {
  if (!/^[2-9TJQKA][cdhs]$/.test(text)) throw new Error(`Invalid card: ${text}`);
  return RANKS.indexOf(text[0]) * 4 + SUITS.indexOf(text[1]);
}
export function cardText(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value >= 52) throw new Error('Card must be an integer from 0 through 51.');
  return RANKS[Math.floor(value / 4)] + SUITS[value % 4];
}
export function validateCards(cards: readonly number[]): void {
  if (new Set(cards).size !== cards.length || cards.some(c => !Number.isInteger(c) || c < 0 || c >= 52)) throw new Error('Duplicate or invalid cards.');
}

/** The flop is revealed atomically. Its presentation order is a symmetry;
 * turn and river positions retain their reveal order and perfect recall. */
export function canonicalBoard(board:readonly number[]):number[]{
  if(board.length<3)return[...board];
  const flop=[...board.slice(0,3)].sort((a,b)=>a-b);return[...flop,...board.slice(3)];
}

function straightHigh(ranks: readonly number[]): number {
  let mask = 0;
  for (const rank of ranks) mask |= 1 << rank;
  for (let high = 12; high >= 4; high--) if ((mask & (31 << (high - 4))) === (31 << (high - 4))) return high + 2;
  return (mask & 0x100f) === 0x100f ? 5 : 0;
}
const score = (category: number, kickers: readonly number[]) => {
  let result = category;
  for (let i = 0; i < 5; i++) result = result * 15 + (kickers[i] ?? 0);
  return result;
};

/** Larger values are stronger. Trusted internal hot path; validate the deal once at its input seam. */
export function rankHand(cards: readonly number[]): number {
  if (cards.length < 5 || cards.length > 7) throw new Error('Hand evaluation needs five through seven cards.');
  const counts = new Array<number>(13).fill(0), suits: number[][] = [[], [], [], []];
  for (const c of cards) { const rank = Math.floor(c / 4); counts[rank]++; suits[c % 4].push(rank); }
  const flush = suits.find(s => s.length >= 5);
  if (flush) { const high = straightHigh(flush); if (high) return score(8, [high]); }
  const ranks: number[] = [], pairs: number[] = [], trips: number[] = [];
  let quad = -1;
  for (let r = 12; r >= 0; r--) {
    if (counts[r]) ranks.push(r);
    if (counts[r] === 4) quad = r;
    if (counts[r] >= 3) trips.push(r);
    if (counts[r] >= 2) pairs.push(r);
  }
  if (quad >= 0) return score(7, [quad + 2, ranks.find(r => r !== quad)! + 2]);
  if (trips.length && pairs.some(r => r !== trips[0])) return score(6, [trips[0] + 2, pairs.find(r => r !== trips[0])! + 2]);
  if (flush) return score(5, flush.sort((a, b) => b - a).slice(0, 5).map(r => r + 2));
  const straight = straightHigh(ranks);
  if (straight) return score(4, [straight]);
  if (trips.length) return score(3, [trips[0] + 2, ...ranks.filter(r => r !== trips[0]).slice(0, 2).map(r => r + 2)]);
  if (pairs.length >= 2) return score(2, [pairs[0] + 2, pairs[1] + 2, ranks.find(r => !pairs.slice(0, 2).includes(r))! + 2]);
  if (pairs.length) return score(1, [pairs[0] + 2, ...ranks.filter(r => r !== pairs[0]).slice(0, 3).map(r => r + 2)]);
  return score(0, ranks.slice(0, 5).map(r => r + 2));
}
export function handCategory(value: number): number { return Math.floor(value / 15 ** 5); }

const suitPermutations: number[][] = [];
function permute(prefix: number[], rest: number[]) {
  if (!rest.length) suitPermutations.push(prefix);
  else for (const value of rest) permute([...prefix, value], rest.filter(v => v !== value));
}
permute([], [0, 1, 2, 3]);

/** Exact suit isomorphism, retaining turn/river reveal order and all private-card information. */
export function canonicalObservation(hole: readonly number[], board: readonly number[]): string {
  let best = '';
  for (const permutation of suitPermutations) {
    const map = (c: number) => Math.floor(c / 4) * 4 + permutation[c % 4];
    const sequence = [...hole.map(map).sort((a, b) => a - b), ...board.slice(0, 3).map(map).sort((a, b) => a - b), ...board.slice(3).map(map)];
    const key = sequence.map(c => c.toString(36).padStart(2, '0')).join('');
    if (!best || key < best) best = key;
  }
  return best;
}

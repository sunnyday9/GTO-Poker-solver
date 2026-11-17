import { card, cardText, validateCards } from './cards.ts';
import { rangeMatrix } from '../domain/range.ts';
import { Deal, HoldemState, validateConfig } from './holdem.ts';
import type { HoldemConfig } from './holdem.ts';
import type { ChanceWorld } from './game.ts';

export interface WeightedHand { hand: string; weight: number }
export interface RiverSpec {
  schema: 'riverlab.river.v1';
  board: string[];
  pot: number;
  stacks: number[];
  button: number;
  smallBlind: number;
  bigBlind: number;
  betSizes: number[];
  maxAggressions: number | null;
  ranges: [WeightedHand[], WeightedHand[]];
}
export interface RiverGame { spec: RiverSpec; config: HoldemConfig; worlds: ChanceWorld[]; compatibleCombos: [string[], string[]] }

export interface ExpandedRiver { config: HoldemConfig; board: number[]; ranges: { cards: number[]; weight: number }[][] }

/** Shared input validation; the enumerating reference and range-vector engine have separate size budgets. */
export function expandRiver(input: RiverSpec, maxCombos = 256): ExpandedRiver {
  if (input.schema !== 'riverlab.river.v1') throw new Error('Unsupported river specification version.');
  const allowed = ['schema', 'board', 'pot', 'stacks', 'button', 'smallBlind', 'bigBlind', 'betSizes', 'maxAggressions', 'ranges'];
  if (Object.keys(input).some(key => !allowed.includes(key))) throw new Error('Unknown river specification field; this solver supports only chip EV and the declared betting/range fields.');
  if (!Array.isArray(input.board) || input.board.length !== 5 || !Array.isArray(input.stacks) || input.stacks.length !== 2 || !Array.isArray(input.ranges) || input.ranges.length !== 2) throw new Error('Exact river solving requires a five-card board, two stacks, and two explicit ranges.');
  const board = input.board.map(card); validateCards(board);
  const config = validateConfig({ ...input, ante: 0 });
  const classes = rangeMatrix(input.board);
  const ranges = input.ranges.map(entries => {
    if (!Array.isArray(entries) || !entries.length || entries.length > 1326) throw new Error('Each range needs 1–1326 weighted entries.');
    const result: { cards: number[]; weight: number }[] = [], seen = new Set<string>();
    for (const entry of entries) {
      if (!entry || typeof entry.hand !== 'string' || !Number.isFinite(entry.weight) || entry.weight <= 0 || entry.weight > 1) throw new Error('Range weights must be greater than zero and at most one.');
      const matches = classes.find(c => c.label === entry.hand);
      const combos = entry.hand === 'ALL' ? classes.flatMap(c => c.available.map(combo => combo.map(card))) : matches ? matches.available.map(combo => combo.map(card)) : /^[2-9TJQKA][cdhs][2-9TJQKA][cdhs]$/.test(entry.hand) ? [[card(entry.hand.slice(0, 2)), card(entry.hand.slice(2))]] : null;
      if (!combos) throw new Error(`Unknown exact combo or hand class: ${entry.hand}`);
      for (const combo of combos) {
        validateCards(combo);
        if (combo.some(c => board.includes(c))) continue;
        const key = [...combo].sort((a, b) => a - b).join(',');
        if (seen.has(key)) throw new Error('Overlapping range entries duplicate a combo.');
        seen.add(key); result.push({ cards: combo, weight: entry.weight });
      }
    }
    if (!result.length || result.length > maxCombos) throw new Error(`Each board-compatible range must have 1–${maxCombos} exact combos.`);
    return result;
  });
  return { config, board, ranges };
}

export function riverGame(input: RiverSpec, maxWorlds = 2048): RiverGame {
  const { config, board, ranges } = expandRiver(input);
  const worlds: ChanceWorld[] = [];
  for (const first of ranges[0]) for (const second of ranges[1]) {
    if (first.cards.some(c => second.cards.includes(c))) continue;
    if (worlds.length >= maxWorlds) throw new Error(`Exact river game exceeds the ${maxWorlds}-world resource limit; reduce the ranges.`);
    worlds.push({ state: HoldemState.river(config, new Deal([first.cards, second.cards], board, false), input.pot), probability: first.weight * second.weight });
  }
  const mass = worlds.reduce((s, w) => s + w.probability, 0);
  if (!mass) throw new Error('The ranges have no mutually compatible deals.');
  for (const world of worlds) world.probability /= mass;
  return { spec: structuredClone(input), config, worlds, compatibleCombos: ranges.map(range => range.map(entry => entry.cards.map(cardText).join(''))) as [string[], string[]] };
}

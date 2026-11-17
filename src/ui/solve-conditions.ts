import { card, validateCards } from '../solver/cards';
import type { Hand, ReplayState } from '../domain/types';
import type { RiverSpec, WeightedHand } from '../solver/river';
import type { SolveBudget } from '../solver/browser-session';
import { rangeMatrix } from '../domain/range';

export interface SolveForm {
  board: string; pot: string; oopStack: string; ipStack: string; bigBlind: string;
  oopRange: string; ipRange: string; betSizes: string; aggressions: string; iterations: string; targetPercent: string;
}
export const SMALL_FORM: SolveForm = { board: 'Ks Qs 2d 7c 3h', pot: '100', oopStack: '100', ipStack: '100', bigBlind: '2',
  oopRange: 'KcKh, AsJs, QcQh, 9s8s', ipRange: 'AcKd, QdJc, Ad5d, Ts9s', betSizes: '50, 100', aggressions: '2', iterations: '3000', targetPercent: '0.5' };
export const DEFAULT_FORM: SolveForm = { ...SMALL_FORM, oopRange: 'ALL', ipRange: 'ALL' };
export const POLARIZED_FORM: SolveForm = { ...DEFAULT_FORM, bigBlind: '100', oopRange: 'KcKh, 9s8s', ipRange: 'AcKd', betSizes: '100', aggressions: '1' };

export function parseRangeText(text: string): WeightedHand[] {
  if (/^(ALL|RANDOM|100%)$/i.test(text.trim())) return rangeMatrix().map(c => ({ hand: c.label, weight: 1 }));
  const tokens = text.trim().split(/[\s,;]+/).filter(Boolean);
  if (!tokens.length) throw new Error('Enter both players’ ranges. A hand history does not provide opponent ranges.');
  if (tokens.length > 169) throw new Error('A range is limited to 169 entries.');
  return tokens.map(token => {
    const parts = token.split(':');
    if (parts.length > 2 || !/^(?:[2-9TJQKA]{2}[so]?|[2-9TJQKA][cdhs][2-9TJQKA][cdhs])$/.test(parts[0])) throw new Error(`Invalid range entry “${token}”. Use AsKs, AKs, QQ, or AKo:0.5.`);
    const weight = parts.length === 2 ? Number(parts[1]) : 1;
    if (!Number.isFinite(weight) || weight <= 0 || weight > 1) throw new Error('Range weights must be greater than 0 and at most 1.');
    return { hand: parts[0], weight };
  });
}
export function parseSolveForm(form: SolveForm): { specification: RiverSpec; budget: SolveBudget } {
  const boardText = form.board.trim();
  const board = boardText.includes(' ') || boardText.includes(',') ? boardText.split(/[\s,]+/).filter(Boolean) : boardText.match(/.{2}/g) ?? [];
  if (board.length !== 5 || board.join('') !== boardText.replace(/[\s,]/g, '')) throw new Error('Enter exactly five river board cards, for example Ks Qs 2d 7c 3h.');
  validateCards(board.map(card));
  const integer = (text: string, label: string, maximum = 100_000_000) => {
    const n = Number(text);
    if (!text.trim() || !Number.isSafeInteger(n) || n <= 0 || n > maximum) throw new Error(`${label} must be a positive integer, at most ${maximum.toLocaleString()}.`);
    return n;
  };
  const pot = integer(form.pot, 'Pot'), bigBlind = integer(form.bigBlind, 'Minimum bet');
  const betSizes = form.betSizes.trim().split(/[\s,]+/).filter(Boolean).map(n => Number(n) / 100);
  if (!betSizes.length || betSizes.length > 3 || betSizes.some(n => !Number.isFinite(n) || n <= 0 || n > 10)) throw new Error('Enter 1–3 bet sizes in percent of pot, each greater than 0 and at most 1,000.');
  const targetPercent = Number(form.targetPercent);
  if (!form.targetPercent.trim() || !Number.isFinite(targetPercent) || targetPercent < 0 || targetPercent > 10) throw new Error('Accuracy target must be between 0 and 10% of the initial pot.');
  const specification: RiverSpec = { schema: 'riverlab.river.v1', board, pot, stacks: [integer(form.oopStack, 'OOP stack'), integer(form.ipStack, 'IP stack')], button: 1,
    smallBlind: Math.max(1, Math.floor(bigBlind / 2)), bigBlind, betSizes, maxAggressions: integer(form.aggressions, 'Aggressive-action cap', 3), ranges: [parseRangeText(form.oopRange), parseRangeText(form.ipRange)] };
  const budget: SolveBudget = { iterations: integer(form.iterations, 'Iteration budget', 50_000), targetExploitability: pot * targetPercent / 100, maxTimeMs: 30_000 };
  if (budget.iterations < 100) throw new Error('The iteration budget must be at least 100.');
  return { specification, budget };
}

export function formFromReplay(hand: Hand, state: ReplayState): SolveForm {
  const live = state.players.filter(p => !p.folded);
  if (state.street !== 'river' || state.board.length !== 5 || live.length !== 2 || live.some(p => p.stack <= 0) || state.players.some(p => p.streetInvested !== 0)) throw new Error('Use a heads-up river before any river betting. Earlier streets, existing wagers, and multiway decisions are not supported by this web solver yet.');
  const order = [...live].sort((a, b) => ((a.seat - hand.button - 1 + hand.capacity) % hand.capacity) - ((b.seat - hand.button - 1 + hand.capacity) % hand.capacity));
  return { ...DEFAULT_FORM, board: state.board.join(' '), pot: String(state.pot), bigBlind: String(hand.bigBlind), oopStack: String(order[0].stack), ipStack: String(order[1].stack),
    oopRange: order[0].name === hand.hero ? order[0].cards.join('') : '', ipRange: order[1].name === hand.hero ? order[1].cards.join('') : '' };
}

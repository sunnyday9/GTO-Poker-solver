// Independently implemented public prefixes, settlement and prize valuation.
// No production transitions/ranking/settlement/ICM are imported.
import { canonicalHand, digest, expandRange, rankSeven } from '../independent-evaluation/river-reference';
import type { EarlierPosition, EarlierReference, EarlierState, EarlierWorld } from './contract';
export { evaluateEarlier } from './profile';

const ranks = '23456789TJQKA', suits = 'cdhs';
export const validCard = (card: string) => card.length === 2 && ranks.includes(card[0]) && suits.includes(card[1]);
export const responseInformationSet = (position: EarlierPosition, hand: string, state: EarlierState) => JSON.stringify([position.street, position.board, state.history, 0, canonicalHand(hand)]);

/** Exact two-player ICM: probability of first is chip share; remaining prize is second. */
export function headsUpPrizeEquity(stacks: readonly number[], payouts: readonly number[]): number[] {
  if (stacks.length !== 2 || payouts.length !== 2 || stacks.some(stack => !Number.isSafeInteger(stack) || stack < 0)
    || !Number.isSafeInteger(stacks[0] + stacks[1])
    || !stacks.some(stack => stack > 0) || payouts.some(prize => !Number.isFinite(prize) || prize < 0) || payouts[0] < payouts[1]) throw new Error('Unsupported heads-up prize inputs.');
  const total = stacks[0] + stacks[1];
  return stacks.map(stack => payouts[1] + stack / total * (payouts[0] - payouts[1]));
}

/** Supported prefixes are fully specified public play, not inferred private behavior. */
export function publicPrefix(position: EarlierPosition): { state: EarlierState; cursor: number } {
  const street = ['preflop', 'flop', 'turn'].indexOf(position.street), bet = position.stacks[1] - (street ? position.bigBlind : 0);
  const history = ['0:call', '1:check'];
  for (let previous = 1; previous < street; previous++) history.push('/', '1:check', '0:check');
  if (street) history.push('/');
  else history.pop();
  history.push(`1:r:${bet}`);
  return { cursor: 2 + street * 2 - (street ? 1 : 0), state: {
    street, actor: 0, remaining: [position.stacks[0] - position.bigBlind, 0], committed: [position.bigBlind, position.stacks[1]],
    roundBets: [street ? 0 : position.bigBlind, bet], folded: [false, false], pending: [true, false],
    lastActedAt: [street ? null : position.bigBlind, bet], currentBet: bet,
    lastFullRaise: Math.max(position.bigBlind, bet - (street ? 0 : position.bigBlind)), aggressions: 1, history,
  } };
}

export function compileEarlier(position: EarlierPosition): EarlierReference {
  const street = ['preflop', 'flop', 'turn'].indexOf(position.street), boardLength = [0, 3, 4][street];
  if (street < 0 || position.button !== 0 || position.stacks.length !== 2 || position.ranges.length !== 2 || position.board.length !== boardLength || new Set(position.board).size !== boardLength || position.board.some(card => !validCard(card))
    || !['chip-ev', 'icm'].includes(position.objective) || position.stacks.some(stack => !Number.isSafeInteger(stack) || stack <= position.bigBlind)
    || !Number.isSafeInteger(position.smallBlind) || position.smallBlind <= 0 || !Number.isSafeInteger(position.bigBlind) || position.bigBlind < position.smallBlind
    || position.payouts.length !== 2 || position.payouts.some((prize, i) => !Number.isSafeInteger(prize) || prize < 0 || (i > 0 && prize > position.payouts[i - 1]))
    || !position.runouts.length || position.runouts.length > 16) throw new Error('Unsupported earlier-street fixture.');
  const seen = new Set<string>();
  for (const runout of position.runouts) {
    if (runout.cards.length !== 5 - boardLength || runout.cards.some(card => !validCard(card)) || new Set([...position.board, ...runout.cards]).size !== 5
      || !Number.isFinite(runout.weight) || runout.weight <= 0 || seen.has(JSON.stringify(runout.cards))) throw new Error('Invalid finite chance support.');
    seen.add(JSON.stringify(runout.cards));
  }
  const { state, cursor } = publicPrefix(position), ranges = position.ranges.map(range => expandRange(range, position.board));
  const worlds: EarlierWorld[] = [], initialEquity = headsUpPrizeEquity(position.stacks, position.payouts);
  const utility = (stacks: number[]) => position.objective === 'chip-ev' ? stacks.map((stack, i) => stack - position.stacks[i])
    : headsUpPrizeEquity(stacks, position.payouts).map((equity, i) => equity - initialEquity[i]);
  for (const first of ranges[0]) for (const second of ranges[1]) {
    if (first.cards.some(card => second.cards.includes(card))) continue;
    const compatible = position.runouts.filter(runout => !runout.cards.some(card => first.cards.includes(card) || second.cards.includes(card)));
    const runoutMass = compatible.reduce((sum, runout) => sum + runout.weight, 0);
    if (!runoutMass) throw new Error('Hole-card pair has no declared chance support; reference incomplete.');
    for (const runout of compatible) {
      const board = [...position.board, ...runout.cards], strengths = [rankSeven([...first.cards, ...board]), rankSeven([...second.cards, ...board])];
      const folded = [position.stacks[0] - position.bigBlind, position.stacks[1] + position.bigBlind];
      const paid = [Math.min(...position.stacks), position.stacks[1]], matched = Math.min(...paid), contested = matched * 2;
      const called = position.stacks.map((stack, player) => stack - matched);
      const winners = strengths[0] === strengths[1] ? [1, 0] : [strengths[0] > strengths[1] ? 0 : 1];
      winners.forEach((player, i) => { called[player] += Math.floor(contested / winners.length) + Number(i < contested % winners.length); });
      for (const stacks of [folded, called]) if (!stacks.every(Number.isSafeInteger) || stacks.some(stack => stack < 0) || stacks[0] + stacks[1] !== position.stacks[0] + position.stacks[1]) throw new Error('Independent integer-chip conservation failed.');
      const informationSet = responseInformationSet(position, first.hand, state);
      const actions = { fold: { stacks: folded, utility: utility(folded) }, call: { stacks: called, utility: utility(called) } };
      worlds.push({ probability: first.weight * second.weight * runout.weight / runoutMass, holes: [first.hand, second.hand], board, informationSet, actions,
        root: { actor: 0, informationSet, actions: { fold: { utility: actions.fold.utility }, call: { utility: actions.call.utility } } } });
      if (worlds.length > 4096) throw new Error('Independent earlier-world resource limit exceeded.');
    }
  }
  const mass = worlds.reduce((sum, world) => sum + world.probability, 0);
  if (!mass) throw new Error('No compatible joint worlds.');
  worlds.forEach(world => { world.probability /= mass; });
  const base = { gameHash: digest(position), complete: true, objective: position.objective, units: position.objective === 'chip-ev' ? 'chips' as const : 'prize-units' as const,
    baseline: position.objective === 'chip-ev' ? 'final-stack-minus-original-hand-starting-stack' : 'final-one-hand-prize-equity-minus-initial-prize-equity',
    scales: position.objective === 'chip-ev' ? [state.committed[0] + state.committed[1], state.committed[0] + state.committed[1]] : initialEquity,
    startingPot: state.committed[0] + state.committed[1], state, cursor, worlds, initialEquity, players: 2,
    measurement: 'conditional-to-fixed-public-all-in-prefix' as const };
  return { ...base, referenceHash: digest(base) };
}

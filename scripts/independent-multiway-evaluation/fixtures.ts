import type { Position, Street } from './reference';
const hands = ['AdAh', 'KdKh', 'QdQh', 'TdTh', '9d9h', '7d7h', '6d6h', '4d4h', '3d3h'];
export function positions(players: 6 | 9, development = false): Position[] {
  const original: Position[] = (['preflop', 'flop', 'turn', 'river'] as Street[]).flatMap((street, streetIndex) => (['chip-ev', 'icm'] as const).flatMap(objective => (['short', 'deep'] as const).map((stackRegime, regimeIndex) => {
    const first = streetIndex ? 1 : 3, base = stackRegime === 'short' ? 4 : 60;
    const stacks = Array.from({ length: players }, (_, i) => base + i * (regimeIndex ? 3 : 1) + Number(development) * 2);
    stacks[first] = base + players * (regimeIndex ? 3 : 1) + 5;
    const holes = hands.slice(0, players), swapped = [...holes]; [swapped[0], swapped[3]] = [swapped[3], swapped[0]];
    const board = development ? ['2s', '5c', '8d', 'Jc', 'Ks'] : ['2c', '5d', '8h', 'Js', 'Ac'];
    return { id: `${development ? 'development-' : ''}${players}-${street}-${objective}-${stackRegime}`, players, street, objective, stackRegime,
      stacks, smallBlind: 1, bigBlind: 2, button: 0, payouts: Array.from({ length: players }, (_, i) => Math.max(0, (players - i - 2) * 100)),
      holes: [holes, swapped], boards: [{ cards: board, weight: 1 }],
      prefix: street === 'river' && stackRegime === 'short' ? 'unopened' : 'multiway-all-in',
      notes: 'Authored limited joint support. Exact finite counterfactual response profile where tractable. Public prefix fixed, never inferred from hidden cards. Unopened river full-profile reference attempted within declared node budget.' };
  })));
  return [...original, ...(['chip-ev', 'icm'] as const).map(objective => ({
    id: `${development ? 'development-' : ''}${players}-river-complete-${objective}`, players, street: 'river' as const, objective, stackRegime: 'short' as const,
    stacks: Array(players).fill(3), smallBlind: 1, bigBlind: 2, button: 0,
    payouts: Array.from({ length: players }, (_, i) => Math.max(0, (players - i - 2) * 100)),
    holes: [hands.slice(0, players)], boards: [{ cards: development ? ['2s', '5c', '8d', 'Jc', 'Ks'] : ['2c', '5d', '8h', 'Js', 'Ac'], weight: 1 }],
    prefix: 'unopened' as const,
    notes: 'Extra complete public river subgame: all seats legally match2preflop and check flop/turn, leaving1chip each. Singleton declared public ranges and full river board. Every seat has its full counterfactual check/short-allin/fold/call policy. Complete only within this declared river subgame, never the original whole hand.'
  }))];
}

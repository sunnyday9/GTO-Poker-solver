import type { EarlierPosition } from './contract';

const range = (...hands: string[]) => hands.map(hand => ({ hand, weight: 1 }));
const create = (id: string, patch: Partial<EarlierPosition>): EarlierPosition => ({
  id, street: 'turn', objective: 'chip-ev', stacks: [10, 10], smallBlind: 1, bigBlind: 2, button: 0,
  board: ['2c', '5d', '8h', 'Js'], ranges: [range('AdAh'), range('KdKh')], runouts: [{ cards: ['Ac'], weight: 1 }], payouts: [100, 40],
  notes: 'Fixed legal heads-up prefix: limp/check preflop, check through any prior postflop street, player 1 all-in; player 0 responds. Conditional subgame only.', ...patch,
});
export const developmentPositions = [create('development-turn-known-win', {})];
export const heldOutPositions: EarlierPosition[] = [
  create('chip-preflop-shallow', { street: 'preflop', board: [], stacks: [3, 7], ranges: [range('AsAh', 'KdKh'), range('QcQd', 'JcJd')], runouts: [{ cards: ['2c', '4d', '6h', '8s', 'Tc'], weight: 1 }, { cards: ['3c', '5d', '7h', '9s', 'Ac'], weight: 1 }] }),
  create('chip-flop-weighted', { street: 'flop', board: ['2c', '5d', '8h'], stacks: [8, 15], ranges: [[{ hand: 'AdAh', weight: 0.4 }, { hand: '6d7d', weight: 0.9 }], range('KdKh', 'QdQh')], runouts: [{ cards: ['Js', 'Ac'], weight: 0.4 }, { cards: ['9c', 'Tc'], weight: 0.6 }] }),
  create('chip-turn-blockers', { board: ['2c', '5d', '8h', 'Js'], stacks: [21, 12], ranges: [range('AdKh', 'QdQh', '8d8s'), range('AdQh', 'KdKh')], runouts: [{ cards: ['Ac'], weight: 0.5 }, { cards: ['9c'], weight: 0.5 }] }),
  create('chip-turn-tie', { board: ['2c', '3d', '4h', '5s'], stacks: [40, 60], ranges: [range('AdKh', '6d7h'), range('AhQd', '6h8d')], runouts: [{ cards: ['9c'], weight: 0.7 }, { cards: ['Tc'], weight: 0.3 }] }),
  create('icm-preflop-asymmetric', { objective: 'icm', street: 'preflop', board: [], stacks: [5, 12], payouts: [1000, 450], ranges: [range('AdAh', 'KdKh'), range('QcQd', 'JcJd')], runouts: [{ cards: ['2c', '4d', '6h', '8s', 'Tc'], weight: 0.3 }, { cards: ['3c', '5d', '7h', '9s', 'Ac'], weight: 0.7 }] }),
  create('icm-flop-short', { objective: 'icm', street: 'flop', board: ['2c', '5d', '8h'], stacks: [6, 9], payouts: [300, 100], ranges: [range('AdAh', '6d7d'), range('KdKh', 'QdQh')], runouts: [{ cards: ['Js', 'Ac'], weight: 1 }, { cards: ['9c', 'Tc'], weight: 1 }] }),
  create('icm-turn-deeper', { objective: 'icm', stacks: [75, 125], payouts: [1000, 0], ranges: [range('AdAh', '6d7d'), range('KdKh', 'QdQh')], runouts: [{ cards: ['Ac'], weight: 0.2 }, { cards: ['9c'], weight: 0.8 }] }),
  create('icm-turn-tie-odd-total', { objective: 'icm', board: ['2c', '3d', '4h', '5s'], stacks: [18, 25], payouts: [500, 200], ranges: [range('AdKh', '6d7h'), range('AhQd', '6h8d')], runouts: [{ cards: ['9c'], weight: 0.8 }, { cards: ['Tc'], weight: 0.2 }] }),
];

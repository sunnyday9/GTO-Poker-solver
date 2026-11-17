import type { ProfilePosition } from './contract';
const create = (id: string, patch: Partial<ProfilePosition>): ProfilePosition => ({ id, street: 'turn', objective: 'chip-ev', stack: 3,
  smallBlind: 1, bigBlind: 2, board: ['2c', '5d', '8h', 'Js'], holes: ['AdAh', 'KdKh'], payouts: [100, 40],
  notes: 'Both actors have one chip behind. Every legal integer bet is the one-chip all-in; checking through remains legal on every remaining street. Singleton declared public ranges, matched full remaining deck; restricted support only.', ...patch });
export const developmentPosition = create('development-turn-two-active-players', {});
export const developmentFacingPosition = create('development-turn-facing-two-active', { stack: 7, facingBet: 2,
  notes: 'Development only: both start the turn with three chips; seat1 bets2, seat0 can fold/call2/short-all-in raise-to3. Calling leaves both with one chip for the full river tree.' });
export const heldOutPositions: ProfilePosition[] = [
  create('profile-chip-preflop-two-active', { street: 'preflop', stack: 3, board: [], holes: ['AsAh', 'QcQd'] }),
  create('profile-icm-preflop-two-active', { street: 'preflop', objective: 'icm', stack: 5, board: [], holes: ['AdAh', 'QcQd'], payouts: [1000, 400] }),
  create('profile-chip-flop-full-deck', { street: 'flop', stack: 3, board: ['3c', '6d', '9h'], holes: ['AsAh', 'KdKh'] }),
  create('profile-icm-flop-full-deck', { street: 'flop', objective: 'icm', stack: 5, board: ['2c', '7d', 'Th'], holes: ['AdAh', 'QcQd'], payouts: [500, 200] }),
  create('profile-chip-turn-paired-board', { stack: 7, board: ['2c', '2d', '8h', 'Js'], holes: ['AdAh', 'KdKh'] }),
  create('profile-chip-turn-straight-board', { stack: 9, board: ['2c', '3d', '4h', '5s'], holes: ['AdKh', '6d7h'] }),
  create('profile-icm-turn-value', { objective: 'icm', stack: 11, board: ['3c', '6d', '9h', 'Js'], holes: ['AdAh', 'KdKh'], payouts: [1000, 0] }),
  create('profile-icm-turn-tie-support', { objective: 'icm', stack: 13, board: ['Ac', 'Kc', 'Qc', 'Jc'], holes: ['2d3h', '4d5h'], payouts: [500, 200] }),
  create('profile-chip-turn-facing-two-active', { stack: 7, facingBet: 2, board: ['3c', '5d', '8h', 'Qs'], holes: ['AsAh', 'JdJh'],
    notes: 'Additional held-out facing-bet/depth coverage: three chips before a two-chip turn opening bet; both actors retain legal choices, including a short raise-to3 and complete check-through river branches after calling.' }),
  create('profile-icm-turn-facing-two-active', { objective: 'icm', stack: 9, facingBet: 2, board: ['2c', '6d', '9h', 'Ks'], holes: ['AdAh', 'QdQh'], payouts: [800, 200],
    notes: 'Additional held-out facing-bet/depth coverage with prize-equity utility: three chips before a two-chip turn opening bet, short raise-to3/call/fold and full river play after calling.' }),
];

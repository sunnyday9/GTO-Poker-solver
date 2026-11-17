import type { RiverInput } from './river-reference';

export interface RiverPosition {
  id: string; method: 'analytical' | 'enumeration'; input: RiverInput;
  notes: string; analyticalValue?: number[];
}
const range = (...hands: string[]) => hands.map(hand => ({ hand, weight: 1 }));
const input = (patch: Partial<RiverInput>): RiverInput => ({
  schema: 'riverlab.river.v1', board: ['2c', '5d', '8h', 'Js', 'Ac'], pot: 100,
  stacks: [40, 40], button: 0, smallBlind: 1, bigBlind: 2, betSizes: [0.5], maxAggressions: 1,
  ranges: [range('AdAh'), range('KdKh')], ...patch,
});
export const developmentPositions: RiverPosition[] = [{ id: 'development-known-winner', method: 'analytical',
  input: input({}), analyticalValue: [50, -50], notes: 'Public singleton ranges: set of aces wins. Checking/calling winner and checking/folding loser is an equilibrium.' }];

/** Frozen before evaluating the shipped candidate. All are river-only chip EV games. */
export const heldOutPositions: RiverPosition[] = [
  { id: 'analytical-oop-nuts', method: 'analytical', input: input({ pot: 80, button: 1, ranges: [range('AdAh'), range('QdQh')] }), analyticalValue: [40, -40], notes: 'Known winner out of position; no profitable bluff against a known winner who calls.' },
  { id: 'analytical-oop-nuts-asymmetric', method: 'analytical', input: input({ pot: 120, stacks: [13, 49], ranges: [range('KdKh'), range('AdAh')] }), analyticalValue: [-60, 60], notes: 'Known winner out of position; player 1 acts first with button 0. Unmatched all-in chips are refunded.' },
  { id: 'analytical-board-tie-even', method: 'analytical', input: input({ board: ['Ac', 'Kc', 'Qc', 'Jc', 'Tc'], pot: 60, ranges: [range('2d3h'), range('4d5h')] }), analyticalValue: [0, 0], notes: 'Both play the royal-flush board; calling every bet and checking is an equilibrium.' },
  { id: 'analytical-board-tie-odd', method: 'analytical', input: input({ board: ['As', 'Ks', 'Qs', 'Js', 'Ts'], pot: 61, stacks: [7, 21], button: 1, ranges: [range('2c3d'), range('4c5d')] }), analyticalValue: [0.5, -0.5], notes: 'Odd chip goes to first seat clockwise from button; tied matched contributions are even.' },
  { id: 'enumerated-weighted-value-bluff', method: 'enumeration', input: input({ pot: 90, stacks: [45, 45], ranges: [[{ hand: 'AdAh', weight: 0.4 }, { hand: '6d7d', weight: 0.8 }], range('KdKh', 'QdQh')] }), notes: 'Weighted value/bluff support with both private hand types; exhaustive compatible worlds.' },
  { id: 'enumerated-blocked-overlap', method: 'enumeration', input: input({ pot: 70, stacks: [19, 31], button: 1, ranges: [[{ hand: 'AdKh', weight: 0.3 }, { hand: 'QdQh', weight: 1 }, { hand: '8d8s', weight: 0.6 }], [{ hand: 'AdQh', weight: 0.7 }, { hand: 'KdKh', weight: 1 }]] }), notes: 'Overlapping hole cards remove incompatible joint deals before weight normalization; three compatible weighted worlds remain.' },
  { id: 'enumerated-ties-and-raises', method: 'enumeration', input: input({ board: ['2c', '3d', '4h', '5s', '9c'], pot: 100, stacks: [12, 20], maxAggressions: 2, ranges: [range('AdKh', '6d7h'), range('AhQd', '6h8d')] }), notes: 'Wheel ties, stronger straights, asymmetric stacks and counterfactual raise paths.' },
  { id: 'enumerated-class-support', method: 'enumeration', input: input({ board: ['2d', '7h', '9c', 'Ts', 'Jd'], pot: 100, stacks: [8, 11], ranges: [range('AA', 'KK', 'QQ', 'AKs'), range('AA', 'KK', 'QQ', 'AQs')] }), notes: 'Separately generated 22-combo class support per seat; still restricted. Ordinary broad-range strategy remains unvalidated.' },
];

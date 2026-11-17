import { card, handCategory, rankHand } from '../solver/cards';

export type PracticeDeal = { id: string; hole: string[]; board: string[] };
export const practiceDeals: Record<string, PracticeDeal> = {
  'full-house': { id: 'full-house', hole: ['As', 'Kd'], board: ['Ah', 'Ac', '7s', '7d', '2c'] },
  'board-straight': { id: 'board-straight', hole: ['2c', '2d'], board: ['As', 'Kh', 'Qd', 'Jc', 'Ts'] },
  'two-pair': { id: 'two-pair', hole: ['As', 'Qd'], board: ['Ah', 'Qc', '7s', '4d', '2c'] },
};
export function assessFive(deal: PracticeDeal, indices: number[]) {
  const available = [...deal.hole, ...deal.board];
  if (indices.length !== 5 || new Set(indices).size !== 5 || indices.some(index => !Number.isInteger(index) || index < 0 || index >= available.length)) return { status: 'incomplete' as const };
  const best = rankHand(available.map(card)), selected = rankHand(indices.map(index => card(available[index])));
  return { status: selected === best ? 'best' as const : 'weaker' as const, category: handCategory(selected) };
}
export function bestFive(deal: PracticeDeal): number[] {
  const available = [...deal.hole, ...deal.board];
  for (let a = 0; a < available.length; a++) for (let b = a + 1; b < available.length; b++) {
    const chosen = available.map((_, i) => i).filter(i => i !== a && i !== b);
    if (assessFive(deal, chosen).status === 'best') return chosen;
  }
  return [];
}
export const flushDraw = { hole: ['As', '8s'], board: ['Ks', '4s', '2d'] };
export const flushOuts = ['Qs', 'Js', 'Ts', '9s', '7s', '6s', '5s', '3s', '2s'];

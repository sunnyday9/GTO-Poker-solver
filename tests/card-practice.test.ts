import { describe, expect, it } from 'vitest';
import { assessFive, bestFive, flushDraw, flushOuts, practiceDeals } from '../src/tutorial/card-practice';

describe('authored interactive card examples', () => {
  it('checks a best hand against all seven cards, accepting equivalent best selections', () => {
    const full = practiceDeals['full-house'];
    expect(assessFive(full, [0, 2, 3, 4, 5])).toEqual({ status: 'best', category: 6 });
    expect(assessFive(full, [0, 1, 2, 3, 4])).toEqual({ status: 'weaker', category: 3 });
    expect(assessFive(practiceDeals['board-straight'], [2, 3, 4, 5, 6])).toEqual({ status: 'best', category: 4 });
    expect(assessFive(practiceDeals['board-straight'], [0, 1, 2, 3, 4]).status).toBe('weaker');
  });
  it('rejects repeated, noninteger, out-of-bounds and incomplete card selections', () => {
    for (const selection of [[], [0, 1, 2, 3], [0, 1, 2, 3, 4, 5], [0, 0, 1, 2, 3], [-1, 0, 1, 2, 3], [0, 1, 2, 3, 7], [0, 1, 2, 3, 4.5]]) {
      expect(assessFive(practiceDeals['full-house'], selection).status).toBe('incomplete');
    }
  });
  it('finds valid best-five hints without changing or duplicating physical cards', () => {
    for (const deal of Object.values(practiceDeals)) {
      const before = JSON.stringify(deal), cards = [...deal.hole, ...deal.board];
      expect(cards).toHaveLength(7); expect(new Set(cards).size).toBe(7);
      const hint = bestFive(deal); expect(new Set(hint).size).toBe(5);
      expect(assessFive(deal, hint).status).toBe('best'); expect(JSON.stringify(deal)).toBe(before);
    }
  });
  it('keeps all nine flush outs unseen and distinct from the five known cards', () => {
    const known = [...flushDraw.hole, ...flushDraw.board];
    expect(new Set(known).size).toBe(5); expect(new Set(flushOuts).size).toBe(9);
    expect(known.filter(value => value.endsWith('s'))).toHaveLength(4);
    expect(flushOuts.every(value => value.endsWith('s') && !known.includes(value))).toBe(true);
    expect(new Set([...known.filter(value => value.endsWith('s')), ...flushOuts]).size).toBe(13);
  });
});

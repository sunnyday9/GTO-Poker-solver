import { describe, expect, it } from 'vitest';
import { ACTIONS, handClassFor, ILLUSTRATIVE_MIXES, mixGradient, rangeMatrix } from '../src/domain/range';

describe('hand-class range model', () => {
  it('partitions all 1,326 private-card combos into 169 unique conventional classes', () => {
    const classes = rangeMatrix();
    expect(new Set(classes.map(c => c.label)).size).toBe(169);
    expect(classes[0].label).toBe('AA');
    expect(classes[1].label).toBe('AKs');
    expect(classes[13].label).toBe('AKo');
    expect(classes[168].label).toBe('22');
    expect(classes.filter(c => c.kind === 'pair')).toHaveLength(13);
    expect(classes.filter(c => c.kind === 'suited')).toHaveLength(78);
    expect(classes.filter(c => c.kind === 'offsuit')).toHaveLength(78);
    const combos = classes.flatMap(c => c.combos.map(combo => [...combo].sort().join('')));
    expect(combos).toHaveLength(1326);
    expect(new Set(combos).size).toBe(1326);
  });
  it('removes board blockers and preserves combinatorial totals on each street', () => {
    for (const board of [[], ['As', 'Kd', '2c'], ['As', 'Kd', '2c', '4h'], ['As', 'Kd', '2c', '4h', '7s']]) {
      const classes = rangeMatrix(board), remaining = 52 - board.length;
      expect(classes.reduce((sum, c) => sum + c.available.length, 0)).toBe(remaining * (remaining - 1) / 2);
      expect(classes.every(c => c.available.every(combo => combo.every(card => !board.includes(card))))).toBe(true);
    }
    expect(rangeMatrix(['As', 'Ah', 'Ad']).find(c => c.label === 'AA')?.available).toHaveLength(0);
    expect(() => rangeMatrix(['As', 'As'])).toThrow();
  });
  it('maps exact hole cards independently of order and suit names', () => {
    expect(handClassFor(['Ks', 'As'])).toBe('AKs');
    expect(handClassFor(['Kh', 'Ad'])).toBe('AKo');
    expect(handClassFor(['7h', '7c'])).toBe('77');
    expect(handClassFor(['As', 'As'])).toBeNull();
    for (const cell of rangeMatrix()) for (const combo of cell.combos) expect(handClassFor(combo)).toBe(cell.label);
  });
  it('keeps missing strategies distinct from zero-frequency actions and validates probability mass', () => {
    expect(mixGradient(null)).toBeUndefined();
    for (const mix of Object.values(ILLUSTRATIVE_MIXES)) {
      expect(ACTIONS.reduce((sum, a) => sum + mix[a.id], 0)).toBeCloseTo(1);
      expect(mixGradient(mix)).toContain('linear-gradient');
    }
    expect(() => mixGradient({ fold: .2, call: .2, raise: .2, jam: .2 })).toThrow('sum');
    expect(() => mixGradient({ fold: Number.NaN, call: 0, raise: 1, jam: 0 })).toThrow();
  });
});

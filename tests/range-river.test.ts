import { describe, expect, it } from 'vitest';
import { RangeRiverSolver } from '../src/solver/range-river';
import { CfrTrainer } from '../src/solver/cfr';
import { riverGame } from '../src/solver/river';
import type { RiverSpec } from '../src/solver/river';
import { strategyAtNode } from '../src/solver/node-strategy';
import { exactMetrics } from '../src/solver/metrics';
import { rangeMatrix } from '../src/domain/range';
import { Random } from '../src/solver/game';
import { cardText } from '../src/solver/cards';

const spec: RiverSpec = { schema: 'riverlab.river.v1', board: ['Ks', 'Qs', '2d', '7c', '3h'], pot: 100, stacks: [100, 100], button: 1, smallBlind: 1, bigBlind: 2,
  betSizes: [.5, 1], maxAggressions: 2, ranges: [[{ hand: 'KcKh', weight: 1 }, { hand: 'AsJs', weight: .31 }, { hand: 'QcQh', weight: .73 }, { hand: '9s8s', weight: 1 }],
    [{ hand: 'AcKd', weight: 1 }, { hand: 'QdJc', weight: .23 }, { hand: 'Ad5d', weight: .73 }, { hand: 'Ts9s', weight: 1 }]] };

describe('shared-tree range-vector river engine', () => {
  it('matches enumerated CFR frequencies, conditional EVs and exact best responses', () => {
    const vector = new RangeRiverSolver(spec), reference = riverGame(spec), trainer = new CfrTrainer(2);
    for (let i = 0; i < 150; i++) { vector.step(); trainer.exactIteration(reference.worlds); }
    for (const path of [[], ['check'], ['r:50'], ['check', 'r:50'], ['r:100', 'call']]) {
      const actual = vector.strategy(path), expected = strategyAtNode(reference.worlds, trainer, path);
      expect(actual.status).toBe(expected.status);
      expect(actual.reachProbability).toBeCloseTo(expected.reachProbability, 10);
      expect(actual.rows).toHaveLength(expected.rows.length);
      for (const row of actual.rows) {
        const r = expected.rows.find(r => r.hand === row.hand)!;
        expect(row.probability).toBeCloseTo(r.probability, 10);
        row.actions.forEach((a, i) => { expect(a.frequency).toBeCloseTo(r.actions[i].frequency, 9); expect(a.ev).toBeCloseTo(r.actions[i].ev, 8); });
      }
    }
    const actual = vector.quality(), expected = exactMetrics(reference.worlds, trainer.averagePolicy);
    for (const key of ['value', 'bestResponse'] as const) actual[key].forEach((v, i) => expect(v).toBeCloseTo(expected[key][i], 8));
    expect(actual.exploitability).toBeCloseTo(expected.exploitability!, 8);
  });
  it('matches reference settlement with unequal stacks, tied boards, odd chips and exact card removal', () => {
    for (const change of [{ stacks: [23, 100], pot: 101 }, { board: ['Ts', 'Js', 'Qs', 'Ks', 'As'], pot: 101,
      ranges: [[{ hand: '2c2d', weight: .4 }, { hand: '3c3d', weight: 1 }], [{ hand: '2c4d', weight: .31 }, { hand: '3c4d', weight: 1 }]] as RiverSpec['ranges'] }]) {
      const input = { ...spec, ...change }, vector = new RangeRiverSolver(input), reference = riverGame(input), trainer = new CfrTrainer(2);
      for (let i = 0; i < 30; i++) { vector.step(); trainer.exactIteration(reference.worlds); }
      const actual = vector.quality(), expected = exactMetrics(reference.worlds, trainer.averagePolicy);
      actual.value.forEach((v, i) => expect(v).toBeCloseTo(expected.value[i], 9));
      actual.bestResponse.forEach((v, i) => expect(v).toBeCloseTo(expected.bestResponse[i], 9));
      expect(actual.value[0] + actual.value[1]).toBeCloseTo(0, 9);
    }
  });
  it('trains every included combo for full ranges without building a million private betting trees', () => {
    const all = rangeMatrix().map(r => ({ hand: r.label, weight: 1 }));
    const vector = new RangeRiverSolver({ ...spec, ranges: [all, all] });
    expect(vector.worlds).toBe(1_070_190);
    expect(vector.ranges.map(r => r.length)).toEqual([1081, 1081]);
    vector.step();
    for (const path of [[], ['check']]) {
      const node = vector.strategy(path);
      expect(node.rows).toHaveLength(1081);
      expect(new Set(node.rows.map(r => r.handClass)).size).toBe(169);
      expect(node.rows.every(r => r.trained)).toBe(true);
      expect(node.rows.reduce((sum, r) => sum + r.probability, 0)).toBeCloseTo(1, 10);
      node.rows.forEach(r => expect(r.actions.reduce((sum, a) => sum + a.frequency, 0)).toBeCloseTo(1, 12));
    }
    const quality = vector.quality();
    expect(quality.value[0] + quality.value[1]).toBeCloseTo(0, 8);
    expect(quality.exploitability).toBeGreaterThan(0);
  });
  it('converges to the independently known polarized river value and mixing frequencies', () => {
    const vector = new RangeRiverSolver({ ...spec, bigBlind: 100, smallBlind: 50, maxAggressions: 1,
      ranges: [[{ hand: 'KcKh', weight: 1 }, { hand: '9s8s', weight: 1 }], [{ hand: 'AcKd', weight: 1 }]] });
    for (let i = 0; i < 10_000; i++) vector.step();
    expect(vector.quality().value[0]).toBeCloseTo(25, 1);
    expect(vector.quality().exploitability).toBeLessThan(.3);
    const bluff = vector.strategy([]).rows.find(r => r.handClass === '98s')!;
    expect(bluff.actions.find(a => a.id === 'r:100')?.frequency).toBeCloseTo(.5, 1);
    expect(vector.strategy(['r:100']).rows[0].actions.find(a => a.id === 'call')?.frequency).toBeCloseTo(.5, 1);
  });
  it('keeps board-impossible classes blocked and rejects incompatible or overlapping broad inputs', () => {
    const all = [{ hand: 'ALL', weight: 1 }];
    const vector = new RangeRiverSolver({ ...spec, board: ['As', 'Ah', 'Ad', 'Ac', '2s'], ranges: [all, all] });
    vector.step();
    const node = vector.strategy([]);
    expect(node.rows.some(r => r.handClass.startsWith('A'))).toBe(false);
    expect(new Set(node.rows.map(r => r.handClass)).size).toBe(144);
    expect(() => new RangeRiverSolver({ ...spec, ranges: [[...all, { hand: 'AA', weight: 1 }], all] })).toThrow('Overlapping');
    expect(() => new RangeRiverSolver({ ...spec, ranges: [[{ hand: 'AcAd', weight: 1 }], [{ hand: 'AcAh', weight: 1 }]] })).toThrow('no mutually compatible');
  });
  it('matches enumerated chance and best responses on independently generated boards, blockers and stack sizes', () => {
    const rng = new Random(913);
    for (let sample = 0; sample < 12; sample++) {
      const draw = rng.deal(17), board = draw.slice(0, 5).map(cardText);
      const hands = Array.from({ length: 6 }, (_, i) => draw.slice(5 + i * 2, 7 + i * 2).map(cardText).join(''));
      // The shared exact combo creates a blocked diagonal; other hands permit valid joint deals.
      const input: RiverSpec = { ...spec, board, pot: 31 + sample * 3, stacks: [20 + sample * 7, 43 + sample * 5], maxAggressions: sample % 3 + 1,
        ranges: [[0, 1, 2].map(i => ({ hand: hands[i], weight: .17 + i * .21 })), [0, 3, 4, 5].map(i => ({ hand: hands[i], weight: .13 + i * .11 }))] };
      const vector = new RangeRiverSolver(input), game = riverGame(input), trainer = new CfrTrainer(2);
      const expected = exactMetrics(game.worlds, trainer.averagePolicy), actual = vector.quality();
      actual.value.forEach((v, p) => expect(v).toBeCloseTo(expected.value[p], 9));
      actual.bestResponse.forEach((v, p) => expect(v).toBeCloseTo(expected.bestResponse[p], 9));
      expect(vector.worlds).toBe(game.worlds.length);
    }
  });
});


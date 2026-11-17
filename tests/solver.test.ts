import { describe, expect, it } from 'vitest';
import { card, canonicalObservation, handCategory, rankHand } from '../src/solver/cards';
import { CfrTrainer } from '../src/solver/cfr';
import { Random } from '../src/solver/game';
import type { GameState, Policy } from '../src/solver/game';
import { defaultConfig, Deal, holdemGame, HoldemState } from '../src/solver/holdem';
import { icmEquities } from '../src/solver/icm';
import { kuhn, kuhnWorlds } from '../src/solver/kuhn';
import { exactMetrics } from '../src/solver/metrics';
import { riverGame } from '../src/solver/river';
import type { RiverSpec } from '../src/solver/river';
import { checkpoint, restore, writeJson } from '../src/solver/artifact';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cards = (text: string) => text.split(' ').map(card);
const deal = (hands = ['As Ad', 'Ks Kd', 'Qs Qd', 'Js Jd']) => new Deal(hands.map(cards), cards('2c 3c 7h 9h Tc'));
const river = (stacks: number[], extra = {}) => HoldemState.river({ ...defaultConfig, stacks, button: stacks.length - 1, ...extra }, deal(['As Ad', 'Ks Kd', 'Qs Qd', 'Js Jd'].slice(0, stacks.length)), 30);

describe('card evaluation', () => {
  it('orders all hand categories and handles wheel, double trips, three pairs, and flush kickers', () => {
    const hands = ['As Qd 9h 7c 4s', 'As Ad 9h 7c 4s', 'As Ad 9h 9c 4s', 'As Ad Ah 7c 4s', 'As 2d 3h 4c 5s', 'As Qs 9s 7s 4s', 'As Ad Ah 7c 7s', 'As Ad Ah Ac 4s', 'As Ks Qs Js Ts'];
    expect(hands.map(h => handCategory(rankHand(cards(h))))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rankHand(cards('As Ad Ah Ks Kd Kh 2s'))).toBe(rankHand(cards('As Ad Ah Ks Kd')));
    expect(rankHand(cards('As Ad Ks Kd Qs Qd 2h'))).toBe(rankHand(cards('As Ad Ks Kd Qs')));
    expect(rankHand(cards('As 2s 3s 4s 5s Kd Qh'))).toBe(rankHand(cards('As 2s 3s 4s 5s')));
  });
  it('matches a separate best-of-five enumeration on random seven-card hands', () => {
    const rng = new Random(41);
    for (let n = 0; n < 300; n++) {
      const seven = rng.deal(7); let best = 0;
      for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) best = Math.max(best, rankHand(seven.filter((_, i) => i !== a && i !== b)));
      expect(rankHand(seven)).toBe(best);
    }
  });
  it('canonicalizes uniform-deck suit isomorphisms but preserves public reveal history', () => {
    expect(canonicalObservation(cards('As Ks'), cards('Qs 2h 4c'))).toBe(canonicalObservation(cards('Ad Kd'), cards('Qd 2c 4h')));
    expect(canonicalObservation(cards('As Kh'), cards('Qs 2h 4c 8c 9d'))).not.toBe(canonicalObservation(cards('As Kh'), cards('Qs 2h 4c 9d 8c')));
  });
});

describe('NLH betting and settlement', () => {
  it('gives heads-up SB/button first preflop and BB first postflop, retaining the BB option', () => {
    let state = HoldemState.initial(defaultConfig, deal(['As Ad', 'Ks Kd']));
    expect(state.player).toBe(0);
    state = state.child('call'); expect(state.player).toBe(1); expect(state.actions()).toContain('check');
    state = state.child('check'); expect(state.data.street).toBe(1); expect(state.player).toBe(1);
    expect(state.deal.visibleBoard(1)).toHaveLength(3);
  });
  it('separates minimum raises, short all-ins, and player-specific cumulative reopening', () => {
    let state = river([1000, 150, 1000, 200], { smallBlind: 50, bigBlind: 100 });
    state = state.child('r:100').child('r:150').child('call').child('r:200');
    expect(state.player).toBe(0); expect(state.canRaise).toBe(true); expect(state.minimumRaiseTo).toBe(300);
    state = state.child('call'); expect(state.player).toBe(2); expect(state.canRaise).toBe(false);
    expect(() => state.child('r:300')).toThrow('Illegal');
    expect(() => state.child('check')).toThrow();
  });
  it('does not reopen a previously checked player for a short opening all-in', () => {
    let state = river([1000, 50, 1000], { smallBlind: 50, bigBlind: 100 });
    state = state.child('check').child('r:50').child('call');
    expect(state.player).toBe(0); expect(state.canRaise).toBe(false);
  });
  it('settles unequal-stack side pots, leaves refunds intact, and attributes actual knockouts', () => {
    const config = { ...defaultConfig, stacks: [100, 200, 300], button: 2 };
    let state = HoldemState.river(config, deal(['Qs Qd', 'As Ad', 'Ks Kd']), 30);
    state = state.child('r:100').child('r:200').child('call');
    expect(state.player).toBe(-1);
    expect(state.settle().stacks).toEqual([0, 530, 100]);
    expect(state.settle().pots.map(p => p.amount)).toEqual([330, 200]);
    expect(state.settle().knockouts).toEqual([{ victim: 0, winners: [1] }]);
    expect(state.returns().reduce((a, b) => a + b, 0)).toBe(0);
    const short = HoldemState.river({ ...defaultConfig, stacks: [100, 20], button: 1 }, deal(['As Ad', 'Ks Kd']), 30).child('r:100').child('call');
    expect(short.settle().pots.find(p => p.refund)?.amount).toBe(80);
  });
  it('assigns an odd split-pot chip left of the button', () => {
    const state = HoldemState.river({ ...defaultConfig, stacks: [100, 100], button: 0 }, new Deal([cards('2c 2d'), cards('3c 3d')], cards('Ts Js Qs Ks As')), 5).child('check').child('check');
    expect(state.settle().stacks).toEqual([102, 103]);
  });
  it('keeps legal rule validation independent from the configured action abstraction', () => {
    const state = river([1000, 1000], { maxAggressions: 0 });
    expect(state.actions()).toEqual(['check']);
    expect(state.child('r:100').data.currentBet).toBe(100);
    expect(() => state.child('r:1')).toThrow();
  });
  it('keeps future cards and opponents out of observations and information sets', () => {
    const config = { ...defaultConfig, button: 0 };
    const a = HoldemState.initial(config, new Deal([cards('As Kd'), cards('Qc Qd')], cards('2c 3c 4h 5h 7s')));
    const b = HoldemState.initial(config, new Deal([cards('As Kd'), cards('Jc Jd')], cards('8c 9c Th 5h 7s')));
    expect(a.informationKey()).toBe(b.informationKey());
    expect(a.observation(0).board).toEqual([]);
    expect(Object.keys(a.observation(0))).not.toContain('opponents');
  });
  it('conserves chips across randomized two-, three-, six-, and nine-player full-street playouts', () => {
    const rng = new Random(900);
    for (const n of [2, 3, 6, 9]) for (let sample = 0; sample < 100; sample++) {
      const config = { ...defaultConfig, stacks: Array.from({ length: n }, () => 1 + rng.integer(40)), ante: sample % 2, button: sample % n };
      let state = holdemGame(config).sample(rng) as HoldemState, plies = 0;
      while (state.player >= 0) {
        expect(state.data.remaining.reduce((s, v, p) => s + v + state.data.committed[p], 0)).toBe(config.stacks.reduce((a, b) => a + b, 0));
        const actions = state.actions(); state = state.child(actions[rng.integer(actions.length)]);
        if (++plies > 256) throw new Error('Playout did not terminate.');
      }
      expect(state.settle().stacks.reduce((a, b) => a + b, 0)).toBe(config.stacks.reduce((a, b) => a + b, 0));
    }
  });
});

describe('strategy learning and independent quality metrics', () => {
  it('matches exact information-set best responses to an independent enumeration of all Kuhn pure policies', () => {
    const worlds = kuhnWorlds(), trainer = new CfrTrainer(2), metrics = exactMetrics(worlds, trainer.averagePolicy);
    const expected = (state: GameState, target: number, policy: Policy): number => state.player < 0 ? state.returns()[target] : state.actions().reduce((sum, a, i) => sum + policy(state)[i] * expected(state.child(a), target, policy), 0);
    for (let target = 0; target < 2; target++) {
      const keys = new Set<string>();
      const scan = (s: GameState) => { if (s.player < 0) return; if (s.player === target) keys.add(s.informationKey()); s.actions().forEach(a => scan(s.child(a))); };
      worlds.forEach(w => scan(w.state));
      const ordered = [...keys]; let best = -Infinity;
      for (let bits = 0; bits < 2 ** ordered.length; bits++) {
        const pure: Policy = s => s.player === target ? [0, 1].map(i => i === ((bits >>> ordered.indexOf(s.informationKey())) & 1) ? 1 : 0) : trainer.averagePolicy(s);
        best = Math.max(best, worlds.reduce((sum, w) => sum + w.probability * expected(w.state, target, pure), 0));
      }
      expect(metrics.bestResponse[target]).toBeCloseTo(best, 12);
    }
  });
  it('converges toward the known Kuhn value and reduces measured exploitability with exact CFR', () => {
    const worlds = kuhnWorlds(), trainer = new CfrTrainer(2);
    const before = exactMetrics(worlds, trainer.averagePolicy);
    for (let i = 0; i < 4000; i++) trainer.exactIteration(worlds);
    const after = exactMetrics(worlds, trainer.averagePolicy);
    expect(after.value[0]).toBeCloseTo(-1 / 18, 2);
    expect(after.exploitability!).toBeLessThan(.02);
    expect(after.exploitability!).toBeLessThan(before.exploitability! / 10);
  });
  it('trains with external sampling and produces deterministic seeded results', () => {
    const a = new CfrTrainer(2, 24), b = new CfrTrainer(2, 24);
    for (let i = 0; i < 8000; i++) { a.sampledIteration(kuhn); b.sampledIteration(kuhn); }
    expect([...a.nodes]).toEqual([...b.nodes]);
    expect(exactMetrics(kuhnWorlds(), a.averagePolicy).exploitability!).toBeLessThan(.04);
  });
  it('does not commit half an iteration when traversal limits are exhausted', () => {
    const trainer = new CfrTrainer(2, 1, { maxInformationSets: 100, maxVisitsPerPass: 2 });
    expect(() => trainer.exactIteration(kuhnWorlds())).toThrow('limit');
    expect(trainer.iterations).toBe(0);
    expect([...trainer.nodes.values()].every(n => [...n.regrets, ...n.strategySum].every(v => v === 0))).toBe(true);
  });
  it('reproduces uninterrupted training after a checkpoint and rejects another game', () => {
    const a = new CfrTrainer(2, 19), b = new CfrTrainer(2, 19), restored = new CfrTrainer(2, 19);
    for (let i = 0; i < 300; i++) a.sampledIteration(kuhn);
    for (let i = 0; i < 100; i++) b.sampledIteration(kuhn);
    const directory = mkdtempSync(join(tmpdir(), 'riverlab-solver-')), path = join(directory, 'checkpoint.json');
    try {
      writeJson(path, checkpoint(b, { game: 'kuhn' }, {}));
      restore(restored, { game: 'kuhn' }, path);
      for (let i = 0; i < 200; i++) restored.sampledIteration(kuhn);
      expect([...restored.nodes]).toEqual([...a.nodes]);
      expect(restored.rng.state).toBe(a.rng.state);
      expect(() => restore(restored, { game: 'holdem' }, path)).toThrow('incompatible');
    } finally { rmSync(path); rmdirSync(directory); }
  });
  it('solves an actual-card polarized river benchmark against its analytic value', () => {
    const spec: RiverSpec = { schema: 'riverlab.river.v1', board: ['Ks', 'Qs', '2d', '7c', '3h'], pot: 100, stacks: [100, 100], button: 1,
      smallBlind: 50, bigBlind: 100, betSizes: [1], maxAggressions: 1,
      ranges: [[{ hand: 'KcKh', weight: 1 }, { hand: '9s8s', weight: 1 }], [{ hand: 'AcKd', weight: 1 }]] };
    const game = riverGame(spec), trainer = new CfrTrainer(2);
    for (let i = 0; i < 4000; i++) trainer.exactIteration(game.worlds);
    const quality = exactMetrics(game.worlds, trainer.averagePolicy);
    expect(quality.value[0]).toBeCloseTo(25, 0);
    expect(quality.exploitability!).toBeLessThan(.5);
    const bluff = game.worlds[1].state;
    expect(trainer.averagePolicy(bluff)[bluff.actions().indexOf('r:100')]).toBeCloseTo(.5, 1);
  });
});

describe('tournament and conditional-range foundations', () => {
  it('computes ICM values with prize conservation, symmetry, and winner-take-all linearity', () => {
    expect(icmEquities([100, 100, 100], [60, 30, 10])).toEqual([100 / 3, 100 / 3, 100 / 3]);
    const values = icmEquities([50, 30, 20], [70, 30]);
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 10);
    expect(icmEquities([50, 30, 20], [100])).toEqual([50, 30, 20]);
    expect(() => icmEquities([100, 0], [100])).toThrow();
  });
  it('weights compatible river deals without merging arbitrary suit-asymmetric ranges', () => {
    const spec: RiverSpec = { schema: 'riverlab.river.v1', board: ['2c', '3c', '7c', '9c', 'Tc'], pot: 100, stacks: [100, 100], button: 1, smallBlind: 1, bigBlind: 2, betSizes: [1], maxAggressions: 1,
      ranges: [[{ hand: 'AsKd', weight: 1 }, { hand: 'AsKh', weight: .5 }], [{ hand: 'QdQh', weight: 1 }]] };
    const game = riverGame(spec);
    expect(game.worlds).toHaveLength(2);
    expect(game.worlds[0].probability).toBeCloseTo(2 / 3);
    expect(game.worlds[0].state.informationKey()).not.toBe(game.worlds[1].state.informationKey());
  });
});

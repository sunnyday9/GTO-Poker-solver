import { describe, expect, it } from 'vitest';
import { SMALL_FORM as DEFAULT_FORM, POLARIZED_FORM, parseSolveForm, parseRangeText, formFromReplay } from '../src/ui/solve-conditions';
import { BrowserRiverSession } from '../src/solver/browser-session';
import { aggregateStrategies, strategyAtNode } from '../src/solver/node-strategy';
import { rootStrategies } from '../src/solver/artifact';
import { replay } from '../src/domain/replay';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { riverGame } from '../src/solver/river';
import { CfrTrainer } from '../src/solver/cfr';

describe('web solver conditions and numerical adapter', () => {
  it('parses conditions, per-combo weights and compact boards without changing the units', () => {
    const request = parseSolveForm({ ...DEFAULT_FORM, board: 'KsQs2d7c3h', targetPercent: '0.25' });
    expect(request.specification.board).toEqual(['Ks', 'Qs', '2d', '7c', '3h']);
    expect(request.specification.betSizes).toEqual([0.5, 1]);
    expect(request.budget.targetExploitability).toBe(0.25);
    expect(parseRangeText('AsKs, QQ:0.25; AKo')).toEqual([{ hand: 'AsKs', weight: 1 }, { hand: 'QQ', weight: 0.25 }, { hand: 'AKo', weight: 1 }]);
    for (const alias of ['ALL', 'random', '100%']) expect(parseRangeText(alias)).toHaveLength(169);
    for (const invalid of ['QQ:0', 'AKs:2', 'AsKs:no', 'garbage', '']) expect(() => parseRangeText(invalid)).toThrow();
    for (const override of [{ board: 'Ks Ks 2d 7c 3h' }, { pot: '' }, { pot: '1.5' }, { iterations: '1' }, { betSizes: '0' }, { aggressions: '4' }]) expect(() => parseSolveForm({ ...DEFAULT_FORM, ...override })).toThrow();
  });
  it('matches the CLI strategy and action EVs at the same exact CFR iteration', () => {
    const request = parseSolveForm(DEFAULT_FORM), trainer = new CfrTrainer(2);
    // Nondegenerate weights avoid floating-point tie-breaking selecting different but indifferent actions.
    request.specification.ranges[0][1].weight = .31;
    const actualSession = new BrowserRiverSession(request.specification, request.budget);
    const exact = riverGame(request.specification);
    for (let i = 0; i < 100; i++) { actualSession.step(); trainer.exactIteration(exact.worlds); }
    const snapshot = actualSession.snapshot([], 'iteration-budget'), cli = rootStrategies(exact.worlds, trainer);
    expect(snapshot.worlds).toBe(15);
    expect(snapshot.node?.rows).toHaveLength(cli.length);
    for (const row of snapshot.node!.rows) {
      const reference = cli.find(r => r.hand === row.hand)!;
      expect(row.trained).toBe(true);
      row.actions.forEach((a, i) => expect(a.frequency).toBeCloseTo(reference.actions[i].frequency, 8));
      row.actions.forEach((a, i) => expect(a.ev).toBeCloseTo(reference.actions[i].ev, 10));
      expect(row.actions.reduce((s, a) => s + a.frequency, 0)).toBeCloseTo(1, 12);
    }
    const changed = new BrowserRiverSession(parseSolveForm({ ...DEFAULT_FORM, pot: '200', oopStack: '60' }).specification, request.budget);
    expect(changed.snapshot([], 'running').node?.actions.map(a => a.id)).not.toEqual(snapshot.node!.actions.map(a => a.id));
  });
  it('conditions a responder on public action likelihoods and keeps terminal nodes empty', () => {
    const request = parseSolveForm(POLARIZED_FORM), session = new BrowserRiverSession(request.specification, request.budget);
    for (let i = 0; i < 100; i++) session.step();
    const response = session.snapshot(['r:100'], 'iteration-budget').node!;
    expect(response.player).toBe(1); expect(response.rows).toHaveLength(1);
    expect(response.rows[0].handClass).toBe('AKo');
    expect(response.rows.reduce((s, r) => s + r.probability, 0)).toBeCloseTo(1, 12);
    expect(response.reachProbability).toBeGreaterThan(0);
    expect(response.reachProbability).toBeLessThan(1);
    const terminal = session.snapshot(['r:100', 'fold'], 'iteration-budget').node!;
    expect(terminal.status).toBe('terminal'); expect(terminal.rows).toEqual([]);
    expect(session.snapshot(['r:999'], 'iteration-budget').nodeError).toContain('not legal');
  });
  it('does not display the trainer’s uniform fallback as a solved frequency', () => {
    const request = parseSolveForm(POLARIZED_FORM), session = new BrowserRiverSession(request.specification, request.budget);
    expect(aggregateStrategies(session.snapshot([], 'running').node!.rows)).toBeNull();
    expect(new BrowserRiverSession({ ...request.specification, ranges: [[{ hand: 'AA', weight: 1 }, { hand: 'AKs', weight: 1 }, { hand: 'QQ', weight: 1 }, { hand: 'JJ', weight: 1 }, { hand: 'TT', weight: 1 }], [{ hand: 'AA', weight: 1 }, { hand: 'KK', weight: 1 }, { hand: 'JJ', weight: 1 }, { hand: 'TT', weight: 1 }]] }, request.budget).engine.worlds).toBeGreaterThan(256);
  });
  it('uses Bayesian action evidence for EVs and leaves zero-probability paths unavailable', () => {
    const request = parseSolveForm(POLARIZED_FORM), game = riverGame(request.specification), trainer = new CfrTrainer(2);
    trainer.exactIteration(game.worlds);
    const roots = game.worlds.map(w => w.state);
    for (const state of roots) {
      const node = trainer.nodes.get(state.informationKey())!;
      const valueHand = state === roots[0];
      node.strategySum = node.actions.map(a => a === (valueHand ? 'r:100' : 'check') ? 1 : 0);
    }
    const response = strategyAtNode(game.worlds, trainer, ['r:100']);
    expect(response.reachProbability).toBeCloseTo(0.5);
    expect(response.rows[0].actions.find(a => a.id === 'call')?.ev).toBe(-150);
    expect(response.rows[0].actions.find(a => a.id === 'fold')?.ev).toBe(-50);
    for (const state of roots) {
      const node = trainer.nodes.get(state.informationKey())!;
      node.strategySum = node.actions.map(a => a === 'check' ? 1 : 0);
    }
    const unreachable = strategyAtNode(game.worlds, trainer, ['r:100']);
    expect(unreachable.status).toBe('unreachable'); expect(unreachable.rows).toEqual([]);
  });
  it('averages per-combo strategy EVs rather than multiplying marginal action averages', () => {
    const result = aggregateStrategies([
      { hand: 'AcAd', handClass: 'AA', probability: 0.25, trained: true, actions: [{ id: 'check', frequency: 1, ev: 10 }, { id: 'r:100', frequency: 0, ev: -20 }] },
      { hand: 'AhAs', handClass: 'AA', probability: 0.75, trained: true, actions: [{ id: 'check', frequency: 0, ev: -10 }, { id: 'r:100', frequency: 1, ev: 20 }] },
    ])!;
    expect(result.actions[0].frequency).toBe(0.25);
    expect(result.strategyEv).toBe(17.5);
  });
  it('copies only supported river roots and leaves opponent ranges for the user', () => {
    const hand = parseText(DEMO_TEXT, 'demo.txt').hands[0];
    const index = hand.events.findIndex(e => e.kind === 'street' && e.street === 'river') + 1;
    const state = replay(hand, index), form = formFromReplay(hand, state);
    expect(form.board).toBe('Qs 8d 2s Jh Ts');
    expect(form.pot).toBe(String(state.pot));
    expect(form.oopRange).toBe(''); expect(form.ipRange).toBe('AsKs');
    expect(() => parseSolveForm(form)).toThrow('both players');
    expect(() => formFromReplay(hand, replay(hand, index + 1))).toThrow('before any river betting');
    expect(() => formFromReplay(hand, replay(hand, 0))).toThrow();
  });
});

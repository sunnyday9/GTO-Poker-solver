import { describe, expect, it } from 'vitest';
import { computePolicy } from '../src/practice/policy';
import type { ActorQuery } from '../src/practice/session';
import { card } from '../src/solver/cards';
import type { GameState } from '../src/solver/game';
import { Deal, HoldemState } from '../src/solver/holdem';
import { OutcomeCfr } from '../src/solver/outcome-cfr';
import { initialPriors } from '../src/solver/session-solver';

const cards = (text: string) => text.match(/../g)!.map(card);
function developmentRiverQuery(): ActorQuery {
  const config = { stacks: [3, 3], button: 0, smallBlind: 1, bigBlind: 2, ante: 0, betSizes: [0.5, 1], maxAggressions: null };
  const holes = [cards('AdAh'), cards('KdKh')], board = cards('2c5d8hJs2d');
  let state = HoldemState.initial(config, new Deal(holes, board, false));
  for (const action of ['call', 'check', 'check', 'check', 'check', 'check', 'check', 'r:1']) state = state.child(action);
  const weights = initialPriors(2).map((range, player) => range.map(hand => Number(hand.cards.every(c => holes[player].includes(c)))));
  return { identity: 'development-terminal-river', seed: 64361, own: holes[1], objective: 'chip-ev', payouts: [100, 40], pending: [],
    model: { schema: 'riverlab.decision.v1', cursor: 8, street: 'river', actor: 1, actors: ['Seat 1', 'Seat 2'], board: ['2c', '5d', '8h', 'Js', '2d'], config, data: structuredClone(state.data), recordedAction: 'call' },
    belief: { schema: 'riverlab.practice-belief.v1', cursor: 8, history: [...state.data.history], objective: 'chip-ev', weights } };
}
function terminalChoice(utilities: readonly number[]): GameState {
  return { player: 0, informationKey: () => 'terminal-choice', actions: () => ['fold', 'call'], returns: () => { throw new Error('Not terminal.'); },
    child: action => ({ player: -1, actions: () => [], informationKey: () => 'terminal', child: () => { throw new Error('Terminal.'); }, returns: () => [utilities[action === 'fold' ? 0 : 1], 0] }) };
}

describe('practice terminal-root variance repair', () => {
  it('avoids a dominated final call through the actual unchanged default practice policy', () => {
    const query = developmentRiverQuery(), reply = computePolicy(query);
    // Independent chip accounting: folding keeps the last chip (-2 from3);
    // calling with KK against public AA on this river loses all3 (-3).
    const expected = reply.record.distribution.reduce((value, action) => value + action.frequency * (action.id === 'fold' ? -2 : -3), 0);
    expect(reply.record.distribution.map(action => action.id)).toEqual(['fold', 'call']);
    expect(-2 - expected).toBeLessThanOrEqual(0.04);
    expect(reply.record.passes).toBe(32);
    expect(reply.record.rootVisits).toBe(64);
    expect(reply.record.quality).toBe('unmeasured');
    expect(computePolicy({ ...query, identity: 'different-transport-identity' }).record.distribution).toEqual(reply.record.distribution);
  });
  it('makes a fully terminal root independent of a common utility offset when explicitly enabled', () => {
    const train = (offset: number) => {
      const trainer = new OutcomeCfr(64361);
      for (let i = 0; i < 32; i++) trainer.episode(terminalChoice([-2 + offset, -3 + offset]), 0, 1, undefined, true);
      return trainer.policy(terminalChoice([-2 + offset, -3 + offset]));
    };
    expect(train(0)).toEqual(train(100));
    expect(train(0)[1]).toBeLessThanOrEqual(0.04);
  });
  it('rejects a nonfinite terminal utility without committing episode updates', () => {
    const trainer = new OutcomeCfr(64361);
    trainer.episode(terminalChoice([-2, -3]), 0, 1, undefined, true);
    const before = trainer.checkpoint();
    expect(() => trainer.episode(terminalChoice([-2, Infinity]), 0, 1, undefined, true)).toThrow();
    expect(trainer.checkpoint()).toEqual(before);
  });
});

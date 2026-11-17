import { describe, expect, it } from 'vitest';
import { Deal, HoldemState } from '../src/solver/holdem';
import { card } from '../src/solver/cards';
import { formatPracticeWager, parsePracticeWager, practiceWagerPresets } from '../src/practice/wagers';

const deal = new Deal(['As Ad', 'Ks Kd', 'Qs Qd'].map(h => h.split(' ').map(card)), '2c 3c 7h 9h Tc'.split(' ').map(card));
const config = { stacks: [1000, 1000, 1000], button: 0, smallBlind: 50, bigBlind: 100, ante: 0, betSizes: [.5, 1], maxAggressions: null };

describe('practice wager entry and legal sizing', () => {
  it('offers minimum, half-pot after calling, pot and all-in as exact raise-to totals', () => {
    const state = HoldemState.initial(config, deal);
    expect(practiceWagerPresets(state).map(p => [p.kind, p.to, p.paid])).toEqual([
      ['minimum', 200, 200], ['half-pot', 225, 225], ['pot', 350, 350], ['all-in', 1000, 1000],
    ]);
    for (const p of practiceWagerPresets(state)) expect(() => state.child(`r:${p.to}`)).not.toThrow();
  });
  it('accepts exact BB conversion and explains fractional-chip input without changing the wager', () => {
    const state = HoldemState.initial({ ...config, bigBlind: 50, smallBlind: 25 }, deal);
    expect(parsePracticeWager(state, '2.5', 'BB')).toEqual({ ok: true, to: 125, paid: 125 });
    expect(parsePracticeWager(state, '125', 'chips')).toEqual({ ok: true, to: 125, paid: 125 });
    expect(parsePracticeWager(state, '2.51', 'BB')).toEqual({ ok: false, code: 'fractional-chip', suggestion: 126 });
    expect(parsePracticeWager(state, '100.5', 'chips')).toEqual({ ok: false, code: 'fractional-chip', suggestion: 101 });
    expect(parsePracticeWager(state, '1', 'BB')).toMatchObject({ ok: false, code: 'range', suggestion: 100 });
  });
  it('keeps a one-chip amount exact when BB conversion requires a recurring decimal', () => {
    const state = HoldemState.initial({ ...config, bigBlind: 3, smallBlind: 1 }, deal);
    const amount = formatPracticeWager(10, 'BB', 3);
    expect(amount).toBe('10/3');
    expect(parsePracticeWager(state, amount, 'BB')).toEqual({ ok: true, to: 10, paid: 10 });
    expect(parsePracticeWager(state, '1/0', 'BB')).toMatchObject({ ok: false, code: 'invalid-amount' });
  });
  it('coalesces short-all-in presets and respects betting that has not reopened', () => {
    let state = HoldemState.river({ ...config, button: 2, stacks: [1000, 150, 1000] }, deal, 30).child('r:100');
    expect(practiceWagerPresets(state)).toEqual([{ kind: 'all-in', to: 150, paid: 150 }]);
    state = state.child('r:150').child('call');
    expect(practiceWagerPresets(state)).toEqual([]);
    expect(parsePracticeWager(state, '3', 'BB')).toEqual({ ok: false, code: 'closed' });
  });
  it('rounds preset half-chip increments upward and rejects unsafe or malformed manual input', () => {
    const state = HoldemState.river({ ...config, button: 2, bigBlind: 10, smallBlind: 5 }, deal, 31);
    expect(practiceWagerPresets(state).find(p => p.kind === 'half-pot')?.to).toBe(16);
    for (const text of ['', '-1', 'NaN', '1e3', '1/0']) expect(parsePracticeWager(state, text, 'chips')).toMatchObject({ ok: false, code: 'invalid-amount' });
    expect(parsePracticeWager(state, '99999999999999999999', 'chips')).toMatchObject({ ok: false, code: 'range', suggestion: 1000 });
  });
});

import type { HoldemState } from '../solver/holdem';

export type WagerUnit = 'BB' | 'chips';
export type WagerPreset = { kind: 'minimum' | 'half-pot' | 'pot' | 'all-in'; to: number; paid: number };
export type WagerEntry = { ok: true; to: number; paid: number }
  | { ok: false; code: 'invalid-amount' | 'fractional-chip' | 'range' | 'closed'; suggestion?: number };

function quantity(input: string): [bigint, bigint] | null {
  const match = input.trim().length <= 64 && /^(\d+)(?:\.(\d+))?(?:\/(\d+))?$/.exec(input.trim());
  if (!match) return null;
  const fraction = match[2] ?? '';
  const denominator = 10n ** BigInt(fraction.length) * BigInt(match[3] ?? 1);
  return denominator === 0n ? null : [BigInt(match[1] + fraction), denominator];
}

export function formatPracticeWager(chips: number, unit: WagerUnit, bigBlind: number): string {
  if (!Number.isSafeInteger(chips) || chips < 0 || !Number.isSafeInteger(bigBlind) || bigBlind <= 0) throw Error('Invalid chip amount or big blind.');
  if (unit === 'chips') return String(chips);
  const decimal = String(chips / bigBlind), exact = quantity(decimal);
  return exact && exact[0] * BigInt(bigBlind) === BigInt(chips) * exact[1] ? decimal : `${chips}/${bigBlind}`;
}

/** Parse decimal input exactly: manually entered BB must never round to a different chip wager. */
export function parsePracticeWager(state: HoldemState, input: string, unit: WagerUnit): WagerEntry {
  if (!state.canRaise) return { ok: false, code: 'closed' };
  const parsed = quantity(input);
  if (!parsed) return { ok: false, code: 'invalid-amount' };
  const [value, denominator] = parsed;
  const numerator = value * BigInt(unit === 'BB' ? state.config.bigBlind : 1);
  const maximum = state.data.roundBets[state.player] + state.data.remaining[state.player];
  const minimum = Math.min(state.minimumRaiseTo, maximum);
  const nearest = (numerator * 2n + denominator) / (2n * denominator);
  const suggestion = Number(nearest > BigInt(maximum) ? BigInt(maximum) : nearest < BigInt(minimum) ? BigInt(minimum) : nearest);
  if (numerator % denominator !== 0n) return { ok: false, code: 'fractional-chip', suggestion };
  const to = Number(numerator / denominator);
  if (!Number.isSafeInteger(to) || to < minimum || to > maximum) return { ok: false, code: 'range', suggestion };
  return { ok: true, to, paid: to - state.data.roundBets[state.player] };
}

/** Fractions use the pot after calling; every target remains an integer-chip raise-to. */
export function practiceWagerPresets(state: HoldemState): WagerPreset[] {
  if (!state.canRaise) return [];
  const paidBefore = state.data.roundBets[state.player];
  const maximum = paidBefore + state.data.remaining[state.player];
  const minimum = Math.min(maximum, state.minimumRaiseTo);
  const target = (fraction: number) => Math.min(maximum, Math.max(minimum,
    state.data.currentBet + Math.round((state.pot + state.callCost) * fraction)));
  const candidates: [WagerPreset['kind'], number][] = [
    ['minimum', minimum], ['half-pot', target(.5)], ['pot', target(1)], ['all-in', maximum],
  ];
  const presets = new Map<number, WagerPreset>();
  for (const [kind, to] of candidates) {
    if (!presets.has(to) || kind === 'all-in') presets.set(to, { kind, to, paid: to - paidBefore });
  }
  return [...presets.values()];
}

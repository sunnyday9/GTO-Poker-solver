import type { ChanceWorld, GameState, SampledGame } from './game.ts';
import { Random } from './game.ts';

class KuhnState implements GameState {
  readonly player: number;
  constructor(readonly cards: readonly number[], readonly history = '') {
    this.player = ['kk', 'bf', 'bc', 'kbf', 'kbc'].includes(history) ? -1 : history.length % 2;
  }
  actions(): readonly string[] { return this.player < 0 ? [] : this.history.endsWith('b') ? ['f', 'c'] : ['k', 'b']; }
  child(action: string): KuhnState {
    if (!this.actions().includes(action)) throw new Error('Illegal Kuhn action.');
    return new KuhnState(this.cards, this.history + action);
  }
  informationKey(): string { return `kuhn:${this.player}:${this.cards[this.player]}:${this.history}`; }
  returns(): readonly number[] {
    if (this.player >= 0) throw new Error('Payoffs require a terminal state.');
    const value = this.history === 'bf' ? 1 : this.history === 'kbf' ? -1 : (this.cards[0] > this.cards[1] ? 1 : -1) * (this.history.endsWith('c') ? 2 : 1);
    return [value, -value];
  }
}
export const kuhn: SampledGame = { players: 2, sample(rng: Random) {
  const a = rng.integer(3), b = rng.integer(2);
  return new KuhnState([a, b >= a ? b + 1 : b]);
} };
export function kuhnWorlds(): ChanceWorld[] {
  const worlds: ChanceWorld[] = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) worlds.push({ state: new KuhnState([a, b]), probability: 1 / 6 });
  return worlds;
}

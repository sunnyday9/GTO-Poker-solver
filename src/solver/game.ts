export interface GameState {
  /** -1 denotes a terminal state. */
  readonly player: number;
  actions(): readonly string[];
  child(action: string): GameState;
  informationKey(): string;
  returns(): readonly number[];
}
export interface ChanceWorld { state: GameState; probability: number }
export interface SampledGame { players: number; sample(rng: Random): GameState }
export type Policy = (state: GameState) => readonly number[];

export class Random {
  state: number;
  constructor(seed: number) {
    if (!Number.isSafeInteger(seed)) throw new Error('Seed must be an integer.');
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  integer(size: number): number { return Math.floor(this.next() * size); }
  choose(probabilities: readonly number[]): number {
    let value = this.next();
    for (let i = 0; i < probabilities.length; i++) { value -= probabilities[i]; if (value < 0) return i; }
    return probabilities.length - 1;
  }
  deal(count: number): number[] {
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 0; i < count; i++) { const j = i + this.integer(52 - i); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return deck.slice(0, count);
  }
}

export function validateWorlds(worlds: readonly ChanceWorld[]): void {
  if (!worlds.length || worlds.some(w => !Number.isFinite(w.probability) || w.probability <= 0)
    || Math.abs(worlds.reduce((s, w) => s + w.probability, 0) - 1) > 1e-9) throw new Error('Chance probabilities must be positive and sum to one.');
}

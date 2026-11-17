export interface EarlierPosition {
  id: string; street: 'preflop' | 'flop' | 'turn'; objective: 'chip-ev' | 'icm';
  stacks: [number, number]; smallBlind: number; bigBlind: number; button: 0;
  board: string[]; ranges: [{ hand: string; weight: number }[], { hand: string; weight: number }[]];
  runouts: { cards: string[]; weight: number }[]; payouts: [number, number]; notes: string;
}
export interface EarlierState {
  street: number; actor: number; remaining: number[]; committed: number[]; roundBets: number[];
  folded: boolean[]; pending: boolean[]; lastActedAt: (number | null)[];
  currentBet: number; lastFullRaise: number; aggressions: number; history: string[];
}
export interface EarlierWorld {
  probability: number; holes: string[]; board: string[]; informationSet: string;
  actions: Record<'fold' | 'call', { stacks: number[]; utility: number[] }>;
  root: ProfileTree;
}
export type ProfileTree = { utility: number[] } | { actor: number; informationSet: string; actions: Record<string, ProfileTree> };
/** Reusable for multi-decision finite subgames; chance is a normalized hidden world distribution. */
export interface ProfileGame {
  gameHash: string; referenceHash: string; complete: boolean; objective: EarlierPosition['objective'];
  units: 'chips' | 'prize-units'; baseline: string; scales: number[]; startingPot: number;
  players: number; worlds: { probability: number; root: ProfileTree }[];
  measurement: 'conditional-to-fixed-public-all-in-prefix' | 'complete-finite-profile';
}
export interface EarlierReference extends ProfileGame {
  state: EarlierState; cursor: number; worlds: EarlierWorld[]; initialEquity: number[];
}
export interface EarlierPolicy {
  gameHash: string; complete: boolean; distributions: Record<string, Record<string, number>>;
  provenance: string; diagnostics?: unknown[];
}

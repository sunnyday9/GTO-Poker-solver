import type { ProfileGame, ProfileTree } from '../independent-earlier-evaluation/contract';
import type { EarlierState } from '../independent-earlier-evaluation/contract';
export interface ProfilePosition {
  id: string; street: 'preflop' | 'flop' | 'turn'; objective: 'chip-ev' | 'icm';
  stack: number; smallBlind: 1; bigBlind: 2; board: string[];
  holes: [string, string]; payouts: [number, number]; notes: string;
  /** Additional facing-bet fixture: both start the street with three chips. */
  facingBet?: 2;
}
export interface PublicNode { state: EarlierState; board: string[]; cursor: number }
export interface InformationSet extends PublicNode { actor: number; own: string; actions: string[] }
export interface CompiledProfile extends ProfileGame {
  position: ProfilePosition; root: PublicNode; informationSets: Map<string, InformationSet>;
  worlds: { probability: number; root: ProfileTree }[];
  terminalStacksChecked: number; chanceWorlds: number;
  terminalStacks: Map<ProfileTree, number[]>;
}
export class ProfileResourceError extends Error {
  constructor(message: string, readonly counts: Record<string, number>) { super(message); }
}

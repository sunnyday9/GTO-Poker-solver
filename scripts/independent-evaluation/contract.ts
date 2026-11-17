/** This contract contains no Riverlab imports. Every world uses actual information
 * available to the actor; worlds indistinguishable to that actor share a key. */
export interface Decision { actor: number; informationSet: string; actions: Record<string, Tree> }
export interface Terminal { utility: number[] }
export type Tree = Decision | Terminal;
export interface FiniteGame {
  schema: 'independent.finite-game.v1'; players: number; gameHash: string;
  objective: 'chip-ev'; units: 'chips'; baseline: 'final-stack-minus-starting-stack-minus-equal-initial-pot-share';
  scale: number; worlds: { probability: number; root: Tree }[];
}
export interface Policy {
  schema: 'independent.policy.v1'; gameHash: string; complete: boolean;
  distributions: Record<string, Record<string, number>>;
  provenance: string;
}
export interface Reference {
  gameHash: string; complete: boolean; units: string; baseline: string;
  origin: string; version: string; license: string; expectedValue?: number[];
}
export interface ExactResult {
  status: 'evaluated' | 'unsupported'; reasons: string[]; informationSets: number;
  value?: number[]; bestResponse?: number[]; gains?: number[]; exploitability?: number;
  fractionOfPot?: number; qualityGate?: boolean; claimedValueError?: number;
}

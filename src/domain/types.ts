export const PARSER_VERSION = 'gg-nlh-mtt/0.1.0';
export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export type EventKind = 'ante' | 'small-blind' | 'big-blind' | 'deal' | 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'return' | 'collect' | 'show' | 'street';
export interface Player { name: string; seat: number; startingStack: number }
export interface HandEvent {
  kind: EventKind;
  text: string;
  street: Street;
  player?: string;
  amount?: number;
  to?: number;
  cards?: string[];
  allIn?: boolean;
}
export interface Hand {
  id: string;
  tournamentId: string;
  title: string;
  timestampLocal: string;
  table: string;
  capacity: number;
  button: number;
  smallBlind: number;
  bigBlind: number;
  hero: string | null;
  players: Player[];
  events: HandEvent[];
  totalPot: number;
  bounty: boolean;
  warnings: string[];
  raw: string;
  parserVersion: string;
  sourceHash: string;
  sourceName: string;
  demo: boolean;
}
export interface ImportProblem { source: string; handId?: string; message: string }
export interface SourceFile { hash: string; name: string; text: string; importedAt: string; demo: boolean }
export interface ParsedImport { hands: Hand[]; sources: SourceFile[]; problems: ImportProblem[] }
export interface Annotation { handId: string; bookmarked: boolean; note: string }
export interface ReplayPlayer extends Player {
  stack: number;
  invested: number;
  streetInvested: number;
  collected: number;
  folded: boolean;
  cards: string[];
  lastAction: string;
}
export interface PotLayer { amount: number; eligible: string[]; uncalled: boolean }
export interface ReplayState { players: ReplayPlayer[]; board: string[]; street: Street; pot: number; layers: PotLayer[]; lastEvent?: HandEvent }

export const voluntaryKinds: EventKind[] = ['fold', 'check', 'call', 'bet', 'raise'];
export const isDecision = (event: HandEvent) => voluntaryKinds.includes(event.kind);

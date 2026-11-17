/** Browser-safe numerical interfaces. Node-only CLI/checkpoint IO lives in separate modules. */
export { card, cardText, validateCards, rankHand, handCategory } from './cards.ts';
export { CfrTrainer, ResourceLimitError } from './cfr.ts';
export { Random } from './game.ts';
export type { GameState, ChanceWorld, SampledGame, Policy } from './game.ts';
export { Deal, HoldemState, holdemGame, defaultConfig, validateConfig,CURRENT_BETTING_RULES,LEGACY_BETTING_RULES,effectiveBettingRules } from './holdem.ts';
export type { HoldemConfig, Settlement,BettingRules } from './holdem.ts';
export { exactMetrics } from './metrics.ts';
export { riverGame } from './river.ts';
export { RangeRiverSolver } from './range-river.ts';
export type { RiverSpec, RiverGame } from './river.ts';
export { icmEquities } from './icm.ts';

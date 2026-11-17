import {canonicalBoard, validateCards} from '../../src/solver/cards';
import {Deal, HoldemState, effectiveBettingRules, validateConfig} from '../../src/solver/holdem';
import type {BettingState, HoldemConfig} from '../../src/solver/holdem';
import type {PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {PopulationLimit} from './meta';

const scalars = ['street', 'actor', 'currentBet', 'lastFullRaise', 'aggressions'] as const;
const arrays = ['remaining', 'committed', 'roundBets', 'folded', 'pending', 'lastActedAt', 'history'] as const;
const boardSizes = [0, 3, 4, 5];
function same(a: readonly unknown[], b: readonly unknown[]) {
 return Array.isArray(a) && a.length === b.length && b.every((v, i) => a[i] === v);
}
function publicData(d: BettingState): BettingState {
 // Deliberate whitelist: never forward arbitrary properties on a caller DTO.
 const copy: BettingState = {street:d.street, actor:d.actor, remaining:[...d.remaining], committed:[...d.committed], roundBets:[...d.roundBets], folded:[...d.folded], pending:[...d.pending], lastActedAt:[...d.lastActedAt], currentBet:d.currentBet, lastFullRaise:d.lastFullRaise, aggressions:d.aggressions, history:[...d.history]};
 for (const k of arrays) Object.freeze(copy[k]);
 return Object.freeze(copy);
}
function matches(d: BettingState, expected: BettingState) {
 return !!d && scalars.every(k => d[k] === expected[k]) && arrays.every(k => same(d[k], expected[k]));
}
export interface OwnStep {before: PublicObservation; action: string; outsideComponentMenu: boolean}
export interface TraceLimits {maximumActions: number; maximumCachedEdges: number; deadline: number}

/** Public betting replay for standard ante/blind roots. Internally uses only a
 * synthetic deal; cards are never read by transitions or settlement here.
 * Components receive whitelisted own/public DTOs, never a state or deal. */
export class PublicOwnTrace {
 readonly config: HoldemConfig;
 readonly rootBoard: readonly number[];
 readonly rootHistory: readonly string[];
 readonly scopeKey: string;
 readonly limits: Readonly<TraceLimits>;
 #root: HoldemState;
 #edges = new Map<string, HoldemState>();
 constructor(config: HoldemConfig, root: BettingState, knownBoard: readonly number[], limits: Partial<TraceLimits> = {}) {
  this.limits = Object.freeze({maximumActions:512, maximumCachedEdges:8192, deadline:Infinity, ...limits});
  if (!Number.isSafeInteger(this.limits.maximumActions) || this.limits.maximumActions < 0 || !Number.isSafeInteger(this.limits.maximumCachedEdges) || this.limits.maximumCachedEdges < 0 || typeof this.limits.deadline !== 'number' || Number.isNaN(this.limits.deadline)) throw Error('Invalid public-trace limits');
  this.checkTime();
  this.config = validateConfig({stacks:[...config.stacks], button:config.button, smallBlind:config.smallBlind, bigBlind:config.bigBlind, ante:config.ante, betSizes:[...config.betSizes], maxAggressions:config.maxAggressions, bettingRules:effectiveBettingRules(config)});
  validateCards(knownBoard);
  if (!root || !Number.isInteger(root.street) || knownBoard.length !== boardSizes[root.street]) throw Error('Root board/street mismatch');
  this.rootBoard = Object.freeze(canonicalBoard(knownBoard));
  this.checkHistory(root.history);
  // The dummy deal is independent of actual private cards and future reveals.
  const unused = Array.from({length:52}, (_,i) => i).filter(c => !this.rootBoard.includes(c));
  const n = this.config.stacks.length;
  const deal = new Deal(Array.from({length:n}, (_,p) => unused.slice(2*p, 2*p+2)), [...this.rootBoard, ...unused.slice(2*n, 2*n+5-this.rootBoard.length)], false);
  this.#root = this.replay(HoldemState.initial(this.config, deal), root.history);
  if (this.#root.player < 0 || !matches(root, this.#root.data)) throw Error('Root is not a supported standard-post public position');
  this.rootHistory = Object.freeze([...this.#root.data.history]);
  this.scopeKey = JSON.stringify({schema:'independent-policy-public-root-v1', config:this.config, board:this.rootBoard, data:publicData(this.#root.data)});
  Object.freeze(this);
 }
 private checkTime() {if (performance.now() >= this.limits.deadline) throw new PopulationLimit('Public-trace deadline');}
 private checkHistory(history: readonly string[]) {
  if (!Array.isArray(history) || history.some(v => typeof v !== 'string')) throw Error('Invalid public history');
  if (history.length > 2*this.limits.maximumActions+4) throw new PopulationLimit('Public-trace history capacity exceeded');
 }
 private replay(start: HoldemState, history: readonly string[], before?: (state: HoldemState, action: string) => void) {
  let state = start, steps = 0;
  while (true) {
   this.checkTime();
   if (!state.data.history.every((v,i) => history[i] === v)) throw Error('Public history prefix/automatic street marker mismatch');
   if (state.data.history.length === history.length) return state;
   if (steps++ >= this.limits.maximumActions) throw new PopulationLimit('Public-trace action capacity exceeded');
   const token = history[state.data.history.length], prefix = `${state.player}:`;
   if (state.player < 0 || !token?.startsWith(prefix)) throw Error('Public history actor mismatch');
   const action = token.slice(prefix.length);
   // Only canonical text for an integer raise; no duplicate aliases in reach.
   if (action.startsWith('r:') && !/^r:(0|[1-9]\d*)$/.test(action)) throw Error('Noncanonical raise text');
   const key = JSON.stringify([state.data.history, action]);
   let child = this.#edges.get(key);
   if (!child) {
    child = state.child(action); // accepts legal off-menu integer raises too
    if (this.#edges.size < this.limits.maximumCachedEdges) this.#edges.set(key, child);
   }
   before?.(state, action);
   state = child;
  }
 }
 trace(input: PublicObservation): {current: PublicObservation; ownSteps: OwnStep[]} {
  this.checkTime();
  this.checkHistory(input.history);
  if (!Array.isArray(input.own) || input.own.length !== 2 || !Array.isArray(input.board) || ![0,3,4,5].includes(input.board.length)) throw Error('Invalid own/public cards');
  validateCards([...input.own, ...input.board]);
  const own = Object.freeze([...input.own].sort((a,b) => a-b)), board = Object.freeze(canonicalBoard(input.board));
  if (!same(board.slice(0,this.rootBoard.length), this.rootBoard) || !this.rootHistory.every((v,i) => input.history[i] === v)) throw Error('Query does not extend declared root');
  const observe = (s: HoldemState): PublicObservation => Object.freeze({player:s.player, own, board:Object.freeze(board.slice(0,boardSizes[s.data.street])), history:Object.freeze([...s.data.history]), actions:Object.freeze([...s.actions()]), betting:publicData(s.data)});
  const ownSteps: OwnStep[] = [];
  const state = this.replay(this.#root, input.history, (s,action) => {
   if (s.player === input.player) ownSteps.push(Object.freeze({before:observe(s), action, outsideComponentMenu:!s.actions().includes(action)}));
  });
  if (state.player < 0 || input.player !== state.player || board.length !== boardSizes[state.data.street] || !same(input.actions,state.actions()) || !matches(input.betting,state.data)) throw Error('Query actor/board/menu/betting mismatch');
  this.checkTime();
  return {current:observe(state), ownSteps};
 }
}

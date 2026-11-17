import type {PolicyReader, PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {PublicOwnTrace} from './public-trace';
import {ownReachMixture} from './own-reach';

export interface PolicyComponent {id: string; player: number; rootScope: string; reader: PolicyReader}
export interface PlayerPopulation {components: readonly PolicyComponent[]; weights: readonly number[]}
const distribution = (v: readonly number[], n: number) => Array.isArray(v) && v.length === n && v.every(p => Number.isFinite(p) && p >= 0 && p <= 1) && Math.abs(v.reduce((s,p) => s+p,0)-1) <= 1e-12;

/** Each player has an independent, private once-per-hand component draw.
 * Behavioral lookup conditions only on this player's own past actions.
 * Callers must supply immutable component readers; fingerprints are audited by
 * the experiment runner. No coverage, response bound or GTO claim is inferred. */
export class IndependentPolicyReader implements PolicyReader {
 #trace: PublicOwnTrace;
 #populations: readonly {components: readonly Readonly<PolicyComponent>[]; weights: readonly number[]}[];
 constructor(trace: PublicOwnTrace, populations: readonly PlayerPopulation[]) {
  if (populations.length !== trace.config.stacks.length) throw Error('Population player count mismatch');
  this.#trace = trace;
  this.#populations = Object.freeze(populations.map((pop,p) => {
   const k = pop.components.length;
   if (k < 1 || k > 32 || !distribution(pop.weights,k) || new Set(pop.components.map(c => c.id)).size !== k || pop.components.some(c => !c.id || c.player !== p || c.rootScope !== trace.scopeKey || typeof c.reader.policyAtPublic !== 'function')) throw Error('Invalid population component/weight/root binding');
   return Object.freeze({weights:Object.freeze([...pop.weights]), components:Object.freeze(pop.components.map(c => Object.freeze({id:c.id, player:p, rootScope:c.rootScope, reader:c.reader})))});
  }));
  Object.freeze(this);
 }
 policyAt(): never {throw Error('Independent mixture requires a complete own/public observation');}
 explain(input: PublicObservation) {
  const trace = this.#trace.trace(input), pop = this.#populations[trace.current.player];
  const read = (c: Readonly<PolicyComponent>, o: PublicObservation) => {
   const row = c.reader.policyAtPublic!(o);
   if (!distribution(row.frequencies,o.actions.length)) throw Error('Invalid component policy/legal menu alignment');
   return [...row.frequencies];
  };
  const current = pop.components.map(c => read(c,trace.current));
  const likelihoods = trace.ownSteps.map(step => pop.components.map(c => {
   const row = read(c,step.before), index = step.before.actions.indexOf(step.action);
   return index < 0 ? 0 : row[index];
  }));
  const result = ownReachMixture(pop.weights,likelihoods,current,trace.current.actions.map(() => 1/trace.current.actions.length),this.#trace.limits.maximumActions);
  return {...result, ownDecisions:trace.ownSteps.length, offMenuOwnDecisions:trace.ownSteps.filter(s => s.outsideComponentMenu).length};
 }
 policyAtPublic(input: PublicObservation) {
  const result = this.explain(input);
  return {frequencies:result.frequencies, covered:false, abstractCovered:false, source:result.zeroOwnReach ? 'independent-own-reach-zero-fallback' : 'independent-own-reach-mixture'};
 }
}

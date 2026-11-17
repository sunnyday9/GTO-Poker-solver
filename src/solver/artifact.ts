import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { CfrTrainer } from './cfr.ts';
import type { ChanceWorld, GameState } from './game.ts';
import { cardText } from './cards.ts';
import { HoldemState } from './holdem.ts';

export const fingerprint = (specification: unknown) => createHash('sha256').update(JSON.stringify(specification)).digest('hex');

export function writeJson(path: string, value: unknown): void {
  const target = resolve(path); mkdirSync(dirname(target), { recursive: true });
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', 'utf8'); renameSync(temporary, target);
}

export function checkpoint<T extends Record<string, unknown>>(trainer: CfrTrainer, specification: unknown, metadata: T) {
  return { schema: 'riverlab.solver.v1', engine: 'reference-ts-cfr-v1', generatedAt: new Date().toISOString(),
    specification, specificationSha256: fingerprint(specification), players: trainer.players, iterations: trainer.iterations,
    visits: trainer.visits, rngState: trainer.rng.state, informationSets: trainer.nodes.size, ...metadata,
    nodes: [...trainer.nodes].map(([key, n]) => ({ key, actions: n.actions, regrets: n.regrets, strategySum: n.strategySum,
      frequencies: (() => { const sum = n.strategySum.reduce((a, b) => a + b, 0); return sum > 0 ? n.strategySum.map(v => v / sum) : n.actions.map(() => 1 / n.actions.length); })(),
      coverage: n.strategySum.some(v => v > 0) ? 'trained' : 'unvisited-average-uniform-fallback' })) };
}

export function restore(trainer: CfrTrainer, specification: unknown, path: string): void {
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  if (saved.schema !== 'riverlab.solver.v1' || saved.engine !== 'reference-ts-cfr-v1' || saved.specificationSha256 !== fingerprint(specification) || fingerprint(saved.specification) !== saved.specificationSha256
    || saved.players !== trainer.players || !Array.isArray(saved.nodes) || saved.nodes.length > trainer.limits.maxInformationSets) throw new Error('Checkpoint is incompatible with this game, objective, or engine.');
  if (![saved.iterations, saved.visits, saved.rngState].every(v => Number.isSafeInteger(v) && v >= 0) || saved.rngState > 0xffffffff) throw new Error('Invalid checkpoint counters.');
  const restored = new Map<string, { actions: string[]; regrets: number[]; strategySum: number[] }>();
  for (const node of saved.nodes) {
    if (typeof node.key !== 'string' || restored.has(node.key) || !Array.isArray(node.actions) || !node.actions.length
      || node.actions.some((a: unknown) => typeof a !== 'string') || new Set(node.actions).size !== node.actions.length
      || !Array.isArray(node.regrets) || !Array.isArray(node.strategySum) || node.regrets.length !== node.actions.length || node.strategySum.length !== node.actions.length
      || node.regrets.some((v: number) => !Number.isFinite(v)) || node.strategySum.some((v: number) => !Number.isFinite(v) || v < 0)) throw new Error('Invalid information-set data in checkpoint.');
    restored.set(node.key, { actions: [...node.actions], regrets: [...node.regrets], strategySum: [...node.strategySum] });
  }
  trainer.nodes.clear(); for (const [key, node] of restored) trainer.nodes.set(key, node);
  trainer.iterations = saved.iterations; trainer.visits = saved.visits; trainer.rng.state = saved.rngState >>> 0;
}

/** Exact action EVs under the average continuation policy, conditioned on the acting player's root hand. */
export function rootStrategies(worlds: readonly ChanceWorld[], trainer: CfrTrainer) {
  const groups = new Map<string, ChanceWorld[]>();
  for (const world of worlds) {
    if (world.state.player < 0) continue;
    const key = world.state.informationKey(), group = groups.get(key) ?? []; group.push(world); groups.set(key, group);
  }
  let visits = 0;
  const value = (state: GameState, player: number): number => {
    if (++visits > 2_000_000) throw new Error('Root action-value evaluation limit reached.');
    if (state.player < 0) return state.returns()[player];
    const strategy = trainer.averagePolicy(state);
    return state.actions().reduce((sum, a, i) => sum + strategy[i] * value(state.child(a), player), 0);
  };
  return [...groups.values()].map(group => {
    const state = group[0].state, probability = group.reduce((sum, w) => sum + w.probability, 0), strategy = trainer.averagePolicy(state);
    return { informationSet: state.informationKey(), player: state.player,
      hand: state instanceof HoldemState ? state.deal.holes[state.player].map(cardText).join('') : null,
      coverage: trainer.hasCoverage(state) ? 'trained' : 'uniform-fallback',
      actions: state.actions().map((id, i) => ({ id, frequency: strategy[i], ev: group.reduce((sum, w) => sum + w.probability / probability * value(w.state.child(id), state.player), 0) })) };
  });
}

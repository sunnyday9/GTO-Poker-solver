import { Random, validateWorlds } from './game.ts';
import type { ChanceWorld, GameState, Policy, SampledGame } from './game.ts';

export interface InformationSet { actions: string[]; regrets: number[]; strategySum: number[] }
export interface TrainerLimits { maxInformationSets: number; maxVisitsPerPass: number }
export class ResourceLimitError extends Error {}
const normalize = (values: readonly number[]) => {
  const positive = values.map(v => Math.max(0, v)), sum = positive.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(sum)) throw new Error('Non-finite strategy weights.');
  return sum > 0 ? positive.map(v => v / sum) : positive.map(() => 1 / values.length);
};

export class CfrTrainer {
  readonly nodes = new Map<string, InformationSet>();
  readonly rng: Random;
  iterations = 0;
  visits = 0;
  constructor(readonly players: number, seed = 1, readonly limits: TrainerLimits = { maxInformationSets: 200_000, maxVisitsPerPass: 2_000_000 }) {
    if (!Number.isInteger(players) || players < 2 || players > 9) throw new Error('Trainer supports two through nine players.');
    this.rng = new Random(seed);
  }
  private node(state: GameState): InformationSet {
    const key = state.informationKey(), actions = state.actions();
    const previous = this.nodes.get(key);
    if (previous) {
      if (previous.actions.join('|') !== actions.join('|')) throw new Error('An information set has inconsistent legal actions.');
      return previous;
    }
    if (this.nodes.size >= this.limits.maxInformationSets) throw new ResourceLimitError('Information-set resource limit reached.');
    const node = { actions: [...actions], regrets: actions.map(() => 0), strategySum: actions.map(() => 0) };
    this.nodes.set(key, node); return node;
  }
  currentPolicy: Policy = state => normalize(this.node(state).regrets);
  /** Unknown observations use an explicit uniform fallback; callers can check hasCoverage. */
  averagePolicy: Policy = state => {
    const node = this.nodes.get(state.informationKey());
    if (node && node.actions.join('|') !== state.actions().join('|')) throw new Error('Average-policy legal actions do not match this state.');
    return node ? normalize(node.strategySum) : state.actions().map(() => 1 / state.actions().length);
  };
  hasCoverage(state: GameState): boolean { return (this.nodes.get(state.informationKey())?.strategySum.reduce((a, b) => a + b, 0) ?? 0) > 0; }

  exactIteration(worlds: readonly ChanceWorld[]): void {
    validateWorlds(worlds);
    const changes = new Map<InformationSet, { regrets: number[]; sums: number[] }>();
    let visits = 0;
    const walk = (state: GameState, reach: number[], chance: number): readonly number[] => {
      if (++visits > this.limits.maxVisitsPerPass) throw new ResourceLimitError('Exact traversal resource limit reached; iteration was not applied.');
      if (state.player < 0) return state.returns();
      const node = this.node(state), strategy = normalize(node.regrets), player = state.player;
      const children = node.actions.map((action, i) => { const next = [...reach]; next[player] *= strategy[i]; return walk(state.child(action), next, chance); });
      const value = Array.from({ length: this.players }, (_, p) => children.reduce((v, child, i) => v + strategy[i] * child[p], 0));
      const counterfactual = chance * reach.reduce((p, r, i) => i === player ? p : p * r, 1);
      let change = changes.get(node);
      if (!change) { change = { regrets: node.actions.map(() => 0), sums: node.actions.map(() => 0) }; changes.set(node, change); }
      for (let i = 0; i < strategy.length; i++) {
        change.regrets[i] += counterfactual * (children[i][player] - value[player]);
        change.sums[i] += chance * reach[player] * strategy[i];
      }
      return value;
    };
    for (const world of worlds) walk(world.state, new Array(this.players).fill(1), world.probability);
    for (const [node, change] of changes) for (let i = 0; i < node.actions.length; i++) { node.regrets[i] += change.regrets[i]; node.strategySum[i] += change.sums[i]; }
    this.iterations++; this.visits += visits;
  }

  sampledIteration(game: SampledGame): void {
    if (game.players !== this.players) throw new Error('Game/trainer player count differs.');
    // Buffer a whole iteration: resource failures do not commit partial regret or average-policy updates.
    const changes = new Map<InformationSet, { regrets: number[]; sums: number[] }>();
    let visits = 0;
    const visit = () => { if (++visits > this.limits.maxVisitsPerPass) throw new ResourceLimitError('Sampled traversal resource limit reached; iteration was not applied.'); };
    const changeFor = (node: InformationSet) => {
      let c = changes.get(node);
      if (!c) { c = { regrets: node.actions.map(() => 0), sums: node.actions.map(() => 0) }; changes.set(node, c); }
      return c;
    };
    const regretWalk = (state: GameState, target: number): number => {
      visit();
      if (state.player < 0) return state.returns()[target];
      const node = this.node(state), strategy = normalize(node.regrets), change = changeFor(node);
      if (state.player !== target) {
        if (this.players === 2) strategy.forEach((v, i) => { change.sums[i] += v; });
        return regretWalk(state.child(node.actions[this.rng.choose(strategy)]), target);
      }
      const values = node.actions.map(a => regretWalk(state.child(a), target));
      const value = values.reduce((v, utility, i) => v + strategy[i] * utility, 0);
      values.forEach((utility, i) => { change.regrets[i] += utility - value; });
      return value;
    };
    // For multiplayer averaging, enumerate this player's actions and importance-correct uniformly sampled other actions.
    const averageWalk = (state: GameState, target: number, ownReach: number, otherSampleReach: number): void => {
      visit();
      if (state.player < 0 || ownReach === 0) return;
      const node = this.node(state), strategy = normalize(node.regrets);
      if (state.player === target) {
        const change = changeFor(node), weight = ownReach / otherSampleReach;
        if (!Number.isFinite(weight)) throw new Error('Averaging importance weight overflow.');
        strategy.forEach((v, i) => { change.sums[i] += weight * v; averageWalk(state.child(node.actions[i]), target, ownReach * v, otherSampleReach); });
      } else averageWalk(state.child(node.actions[this.rng.integer(node.actions.length)]), target, ownReach, otherSampleReach / node.actions.length);
    };
    for (let player = 0; player < this.players; player++) regretWalk(game.sample(this.rng), player);
    if (this.players > 2) for (let player = 0; player < this.players; player++) averageWalk(game.sample(this.rng), player, 1, 1);
    for (const [node, change] of changes) for (let i = 0; i < node.actions.length; i++) { node.regrets[i] += change.regrets[i]; node.strategySum[i] += change.sums[i]; }
    this.iterations++; this.visits += visits;
  }
}

import type { Decision, ExactResult, FiniteGame, Policy, Reference, Tree } from './contract';

export const EXACT_TOLERANCE = 1e-9;
export function evaluateExact(game: FiniteGame, policy: Policy, reference: Reference, claimedValue?: number[]): ExactResult {
  const reasons: string[] = [];
  if (!reference.complete) reasons.push('Reference is partial.');
  if (!policy.complete) reasons.push('Candidate policy is partial.');
  if (reference.gameHash !== game.gameHash || policy.gameHash !== game.gameHash) reasons.push('Game/reference/policy identity mismatch.');
  if (reference.units !== game.units || reference.baseline !== game.baseline) reasons.push('Unknown or mismatched utility units/baseline.');
  if (reasons.length) return { status: 'unsupported', reasons, informationSets: 0 };
  if (!Number.isInteger(game.players) || game.players < 2 || game.players > 9 || !Number.isFinite(game.scale) || !(game.scale > 0) || !game.worlds.length) throw new Error('Invalid finite game.');
  if (Math.abs(game.worlds.reduce((sum, world) => sum + world.probability, 0) - 1) > EXACT_TOLERANCE) throw new Error('World probabilities must normalize.');
  const groups = new Map<string, { actor: number; depth: number; actions: string[]; memory: string }>();
  const check = (tree: Tree, depth: number, ancestors: Set<string>, memories: string[][]) => {
    if ('utility' in tree) {
      if (tree.utility.length !== game.players || !tree.utility.every(Number.isFinite)
        || Math.abs(tree.utility.reduce((a, b) => a + b, 0)) > EXACT_TOLERANCE) throw new Error('Invalid zero-sum terminal utility.');
      return;
    }
    const actions = Object.keys(tree.actions), previous = groups.get(tree.informationSet), distribution = policy.distributions[tree.informationSet];
    if (!Number.isInteger(tree.actor) || tree.actor < 0 || tree.actor >= game.players || !actions.length) throw new Error('Invalid actor/actions.');
    if (ancestors.has(tree.informationSet)) throw new Error('An information set repeats within a history.');
    const memory = JSON.stringify(memories[tree.actor]);
    if (previous && (previous.actor !== tree.actor || previous.depth !== depth || previous.actions.join('|') !== actions.join('|'))) throw new Error('Inconsistent information-set observations/actions.');
    if (previous && previous.memory !== memory) throw new Error('Best-response evaluator requires perfect recall.');
    groups.set(tree.informationSet, { actor: tree.actor, depth, actions, memory });
    if (!distribution) throw new Error(`Missing counterfactual policy: ${tree.informationSet}`);
    if (Object.keys(distribution).sort().join('|') !== [...actions].sort().join('|') || actions.some(action => !Number.isFinite(distribution[action]) || distribution[action] < 0)
      || Math.abs(actions.reduce((sum, action) => sum + distribution[action], 0) - 1) > EXACT_TOLERANCE) throw new Error(`Malformed or illegal policy: ${tree.informationSet}`);
    const next = new Set(ancestors).add(tree.informationSet);
    for (const [action, child] of Object.entries(tree.actions)) {
      const nextMemories = memories.map((history, player) => player === tree.actor ? [...history, JSON.stringify([tree.informationSet, action])] : history);
      check(child, depth + 1, next, nextMemories);
    }
  };
  for (const world of game.worlds) {
    if (!Number.isFinite(world.probability) || world.probability <= 0) throw new Error('World mass must be positive.');
    check(world.root, 0, new Set(), Array.from({ length: game.players }, () => []));
  }
  const values = (tree: Tree): number[] => {
    if ('utility' in tree) return tree.utility;
    const result = Array(game.players).fill(0);
    for (const [action, child] of Object.entries(tree.actions)) values(child).forEach((value, player) => { result[player] += policy.distributions[tree.informationSet][action] * value; });
    return result;
  };
  const value = Array(game.players).fill(0);
  game.worlds.forEach(world => values(world.root).forEach((v, player) => { value[player] += world.probability * v; }));
  const bestResponse = Array.from({ length: game.players }, (_, target) => {
    const layers: { tree: Tree; opponentReach: number }[][] = [];
    const enumerate = (tree: Tree, opponentReach: number, depth: number) => {
      (layers[depth] ??= []).push({ tree, opponentReach });
      if ('utility' in tree) return;
      for (const [action, child] of Object.entries(tree.actions)) enumerate(child,
        opponentReach * (tree.actor === target ? 1 : policy.distributions[tree.informationSet][action]), depth + 1);
    };
    game.worlds.forEach(world => enumerate(world.root, world.probability, 0));
    const utility = new Map<Tree, number>();
    for (let depth = layers.length - 1; depth >= 0; depth--) {
      const decisions = new Map<string, { tree: Decision; opponentReach: number }[]>();
      for (const { tree, opponentReach } of layers[depth]) {
        if ('utility' in tree) utility.set(tree, tree.utility[target]);
        else if (tree.actor !== target) utility.set(tree, Object.entries(tree.actions).reduce((sum, [action, child]) => sum + policy.distributions[tree.informationSet][action] * utility.get(child)!, 0));
        else { const group = decisions.get(tree.informationSet) ?? []; group.push({ tree, opponentReach }); decisions.set(tree.informationSet, group); }
      }
      for (const group of decisions.values()) {
        const actions = Object.keys(group[0].tree.actions);
        const totals = actions.map(action => group.reduce((sum, node) => sum + node.opponentReach * utility.get(node.tree.actions[action])!, 0));
        const best = actions[totals.indexOf(Math.max(...totals))];
        group.forEach(node => utility.set(node.tree, utility.get(node.tree.actions[best])!));
      }
    }
    return game.worlds.reduce((sum, world) => sum + world.probability * utility.get(world.root)!, 0);
  });
  if (bestResponse.some((v, player) => v + EXACT_TOLERANCE < value[player])) throw new Error('Independent best response is below the profile value.');
  const gains = bestResponse.map((v, player) => Math.max(0, v - value[player]));
  const exploitability = game.players === 2 ? (gains[0] + gains[1]) / 2 : undefined;
  const claimedValueError = claimedValue ? Math.max(...value.map((v, player) => Math.abs(v - claimedValue[player]))) : undefined;
  if (claimedValue && (claimedValue.length !== game.players || !claimedValue.every(Number.isFinite) || claimedValueError! > EXACT_TOLERANCE)) reasons.push('Claimed root value disagrees with independent payoff evaluation.');
  return { status: 'evaluated', reasons, informationSets: groups.size, value, bestResponse, gains, exploitability,
    fractionOfPot: exploitability === undefined ? undefined : exploitability / game.scale,
    qualityGate: exploitability !== undefined && exploitability / game.scale <= 0.005 && !reasons.length, claimedValueError };
}

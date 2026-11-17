import type { EarlierPolicy, ProfileGame, ProfileTree } from './contract';

const tolerance = 1e-9;
/** Exact finite-profile evaluation, reusable across arbitrary shallow finite trees.
 * Actor observations and perfect-recall memories, rather than hidden worlds,
 * determine a best-response choice. No production implementations are called. */
export function evaluateEarlier(game: ProfileGame, policy: EarlierPolicy, claimedValue?: number[]) {
  const reasons: string[] = [];
  if (!game.complete) reasons.push('Reference is partial.');
  if (!policy.complete) reasons.push('Policy is partial.');
  if (policy.gameHash !== game.gameHash) reasons.push('Policy/reference game mismatch.');
  if ((game.objective === 'chip-ev' && (game.units !== 'chips' || game.baseline !== 'final-stack-minus-original-hand-starting-stack'))
    || (game.objective === 'icm' && (game.units !== 'prize-units' || game.baseline !== 'final-one-hand-prize-equity-minus-initial-prize-equity'))) reasons.push('Unknown utility units or baseline.');
  if (reasons.length) return { status: 'unsupported', reasons, completeProfileGate: 'not-evaluated', measurement: game.measurement,
    gains: undefined as number[] | undefined, perPlayerGate: undefined as (boolean | null)[] | undefined,
    value: undefined as number[] | undefined, bestResponse: undefined as number[] | undefined,
    normalizedGains: undefined as (number | null)[] | undefined, actionValues: undefined as Record<string, Record<string, number>> | undefined };
  if (!Number.isInteger(game.players) || game.players < 2 || game.players > 9 || !game.worlds.length || game.scales.length !== game.players
    || Math.abs(game.worlds.reduce((sum, world) => sum + world.probability, 0) - 1) > tolerance) throw new Error('Invalid finite profile dimensions/mass.');
  const groups = new Map<string, { actor: number; depth: number; actions: string[]; memory: string }>();
  const validate = (tree: ProfileTree, depth: number, memories: string[][]) => {
    if ('utility' in tree) {
      if (tree.utility.length !== game.players || !tree.utility.every(Number.isFinite) || Math.abs(tree.utility.reduce((sum, value) => sum + value, 0)) > tolerance) throw new Error('Invalid zero-sum utility.');
      return;
    }
    if (!Number.isInteger(tree.actor) || tree.actor < 0 || tree.actor >= game.players) throw new Error('Invalid actor.');
    const actions = Object.keys(tree.actions), previous = groups.get(tree.informationSet), memory = JSON.stringify(memories[tree.actor]);
    if (!actions.length || (previous && (previous.actor !== tree.actor || previous.depth !== depth || JSON.stringify(previous.actions) !== JSON.stringify(actions) || previous.memory !== memory))) throw new Error('Inconsistent information set or imperfect recall.');
    groups.set(tree.informationSet, { actor: tree.actor, depth, actions, memory });
    const distribution = policy.distributions[tree.informationSet];
    if (!distribution) throw new Error(`Missing counterfactual policy: ${tree.informationSet}`);
    if (JSON.stringify(Object.keys(distribution).sort()) !== JSON.stringify([...actions].sort()) || actions.some(action => !Number.isFinite(distribution[action]) || distribution[action] < 0)
      || Math.abs(actions.reduce((sum, action) => sum + distribution[action], 0) - 1) > tolerance) throw new Error('Malformed or illegal policy.');
    if (memories[tree.actor].some(entry => JSON.parse(entry)[0] === tree.informationSet)) throw new Error('Repeated information set.');
    for (const [action, child] of Object.entries(tree.actions)) validate(child, depth + 1, memories.map((history, player) => player === tree.actor ? [...history, JSON.stringify([tree.informationSet, action])] : history));
  };
  for (const world of game.worlds) {
    if (!Number.isFinite(world.probability) || world.probability <= 0) throw new Error('Invalid world mass.');
    validate(world.root, 0, Array.from({ length: game.players }, () => []));
  }
  const values = (tree: ProfileTree): number[] => {
    if ('utility' in tree) return tree.utility;
    const utility = Array(game.players).fill(0);
    Object.entries(tree.actions).forEach(([action, child]) => values(child).forEach((value, player) => { utility[player] += policy.distributions[tree.informationSet][action] * value; }));
    return utility;
  };
  const value = Array(game.players).fill(0);
  game.worlds.forEach(world => values(world.root).forEach((utility, player) => { value[player] += world.probability * utility; }));
  const bestResponse = Array.from({ length: game.players }, (_, target) => {
    const layers: { tree: ProfileTree; opponentReach: number }[][] = [];
    const visit = (tree: ProfileTree, reach: number, depth: number) => {
      (layers[depth] ??= []).push({ tree, opponentReach: reach });
      if ('utility' in tree) return;
      Object.entries(tree.actions).forEach(([action, child]) => visit(child, reach * (tree.actor === target ? 1 : policy.distributions[tree.informationSet][action]), depth + 1));
    };
    game.worlds.forEach(world => visit(world.root, world.probability, 0));
    const utility = new Map<ProfileTree, number>();
    for (let depth = layers.length - 1; depth >= 0; depth--) {
      const decisions = new Map<string, { tree: Extract<ProfileTree, { actor: number }>; opponentReach: number }[]>();
      for (const node of layers[depth]) {
        const { tree } = node;
        if ('utility' in tree) utility.set(tree, tree.utility[target]);
        else if (tree.actor !== target) utility.set(tree, Object.entries(tree.actions).reduce((sum, [action, child]) => sum + policy.distributions[tree.informationSet][action] * utility.get(child)!, 0));
        else { const group = decisions.get(tree.informationSet) ?? []; group.push({ tree, opponentReach: node.opponentReach }); decisions.set(tree.informationSet, group); }
      }
      for (const group of decisions.values()) {
        const actions = Object.keys(group[0].tree.actions), totals = actions.map(action => group.reduce((sum, node) => sum + node.opponentReach * utility.get(node.tree.actions[action])!, 0));
        const best = actions[totals.indexOf(Math.max(...totals))];
        group.forEach(node => utility.set(node.tree, utility.get(node.tree.actions[best])!));
      }
    }
    return game.worlds.reduce((sum, world) => sum + world.probability * utility.get(world.root)!, 0);
  });
  if (bestResponse.some((utility, player) => utility + tolerance < value[player])) throw new Error('Best response below frozen policy value.');
  const gains = bestResponse.map((utility, player) => Math.max(0, utility - value[player]));
  if (claimedValue && (claimedValue.length !== game.players || !claimedValue.every(Number.isFinite) || value.some((utility, player) => Math.abs(utility - claimedValue[player]) > tolerance))) reasons.push('Claimed value differs from independent accounting.');
  const perPlayerGate = gains.map((gain, player) => Number.isFinite(game.scales[player]) && game.scales[player] > 0 ? gain / game.scales[player] <= 0.01 && !reasons.length : null);
  const actionValues: Record<string, Record<string, number>> = {};
  // Conditional root alternatives use identical exact worlds and declared own-hand posterior.
  for (const world of game.worlds) if (!('utility' in world.root)) {
    const root = world.root, row = actionValues[root.informationSet] ??= {};
    const mass = game.worlds.filter(other => !('utility' in other.root) && other.root.informationSet === root.informationSet).reduce((sum, other) => sum + other.probability, 0);
    for (const [action, child] of Object.entries(root.actions)) row[action] = (row[action] ?? 0) + world.probability / mass * values(child)[root.actor];
  }
  return { status: 'evaluated', reasons, measurement: game.measurement, value, bestResponse, gains, perPlayerGate,
    normalizedGains: gains.map((gain, player) => Number.isFinite(game.scales[player]) && game.scales[player] > 0 ? gain / game.scales[player] : null), actionValues,
    completeProfileGate: game.measurement === 'complete-finite-profile' ? perPlayerGate.every(gate => gate === true) && !reasons.length : 'not-evaluated' };
}

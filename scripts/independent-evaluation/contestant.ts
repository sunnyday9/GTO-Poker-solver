/** The ONLY production adapter. Reference modules must never import this module. */
import { RangeRiverSolver } from '../../src/solver/range-river';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Policy, Tree } from './contract';
import { canonicalHand, informationSet } from './river-reference';
import type { compileRiver, RiverInput } from './river-reference';

// Historical baseline source is retained under ignored output/ and is not part
// of the source bundle. Load it only for baseline runs when the capture exists.
const baselinePath = fileURLToPath(new URL('../../output/fresh-user-repairs/baseline/src/solver/range-river.ts', import.meta.url));
const BaselineRiverSolver: typeof RangeRiverSolver | undefined = existsSync(baselinePath)
  ? (await import(pathToFileURL(baselinePath).href)).RangeRiverSolver
  : undefined;

interface ContestantNode { state: { player: number }; actions: string[]; children: ContestantNode[]; payoff: number[] }
export function shippedPolicy(input: RiverInput, reference: ReturnType<typeof compileRiver>, iterations: number, deadline: number, variant: 'baseline' | 'candidate' = 'candidate') {
  if (variant === 'baseline' && !BaselineRiverSolver) throw new Error('Captured baseline source is unavailable in this source bundle.');
  const solver = variant === 'baseline' ? new BaselineRiverSolver!(input) : new RangeRiverSolver(input);
  for (let i = 0; i < iterations; i++) {
    if (performance.now() > deadline) throw new Error('Candidate per-case resource deadline exceeded.');
    solver.step();
  }
  const checkpoint = solver.checkpoint();
  let index = 0, fallbackInformationSets = 0;
  const distributions: Policy['distributions'] = {};
  const exportNode = (node: ContestantNode, path: string[]) => {
    const saved = checkpoint.nodes[index++], actor = node.state.player;
    if (actor < 0) return;
    for (let combo = 0; combo < solver.ranges[actor].length; combo++) {
      const sums = saved.sums.subarray(combo * node.actions.length, (combo + 1) * node.actions.length);
      const total = sums.reduce((sum, value) => sum + value, 0);
      if (total === 0) fallbackInformationSets++;
      distributions[informationSet(path, actor, solver.ranges[actor][combo].hand)] = Object.fromEntries(node.actions.map((action, a) => [action, total > 0 ? sums[a] / total : 1 / node.actions.length]));
    }
    node.children.forEach((child, action) => exportNode(child, [...path, node.actions[action]]));
  };
  exportNode(solver.root, []);
  // Compare every public transition and per-world terminal payoff, using production
  // ranking only on the contestant side. No ranking-code reuse by the reference.
  const ranks = solver.ranges.map(range => new Map(range.map(combo => [canonicalHand(combo.hand), combo.rank])));
  let worldIndex = 0, checkedTerminals = 0;
  for (const first of reference.ranges[0]) for (const second of reference.ranges[1]) {
    if (first.cards.some(card => second.cards.includes(card))) continue;
    const outcome = Math.sign(ranks[0].get(first.hand)! - ranks[1].get(second.hand)!);
    const match = (tree: Tree, node: ContestantNode) => {
      if ('utility' in tree) {
        if (node.state.player !== -1 || Math.abs(tree.utility[0] - node.payoff[outcome + 1]) > 1e-9) throw new Error('Contestant/reference settlement or ranking mismatch.');
        checkedTerminals++; return;
      }
      if (tree.actor !== node.state.player || JSON.stringify(Object.keys(tree.actions)) !== JSON.stringify(node.actions)) throw new Error('Contestant/reference legal tree mismatch.');
      Object.values(tree.actions).forEach((child, action) => match(child, node.children[action]));
    };
    match(reference.game.worlds[worldIndex++].root, solver.root);
  }
  if (worldIndex !== solver.worlds) throw new Error('Contestant/reference joint distribution count mismatch.');
  const policy: Policy = { schema: 'independent.policy.v1', gameHash: reference.game.gameHash, complete: true, distributions,
    provenance: 'Shipped RangeRiverSolver checkpoint average sums; zero-sum rows use the shipped normalize() uniform fallback, including zero-reach paths.' };
  return { policy, fallbackInformationSets, checkedTerminals, claimed: solver.quality(), iterations: solver.iterations };
}

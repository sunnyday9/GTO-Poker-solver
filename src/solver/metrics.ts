import { validateWorlds } from './game.ts';
import type { ChanceWorld, Policy } from './game.ts';

export interface QualityMetrics { value: number[]; bestResponse: number[]; nashConv: number; exploitability: number | null; evaluatedStates: number }

/** Exact information-set best responses on the supplied finite game, not a full-NLH certificate. */
export function exactMetrics(worlds: readonly ChanceWorld[], policy: Policy, players = 2, maxVisits = 2_000_000): QualityMetrics {
  validateWorlds(worlds);
  let visits = 0;
  const visit = () => { if (++visits > maxVisits) throw new Error('Best-response evaluation resource limit reached.'); };
  const expected = (world: ChanceWorld): number[] => {
    visit(); const state = world.state;
    if (state.player < 0) return state.returns().map(v => world.probability * v);
    const strategy = policy(state), values = new Array<number>(players).fill(0);
    state.actions().forEach((a, i) => expected({ state: state.child(a), probability: world.probability * strategy[i] }).forEach((v, p) => { values[p] += v; }));
    return values;
  };
  const response = (belief: readonly ChanceWorld[], target: number): number => {
    visit();
    if (!belief.length) return 0;
    if (belief[0].state.player < 0) return belief.reduce((sum, w) => sum + w.probability * w.state.returns()[target], 0);
    if (belief[0].state.player === target) {
      const informationSets = new Map<string, ChanceWorld[]>();
      for (const w of belief) { const key = w.state.informationKey(); const group = informationSets.get(key) ?? []; group.push(w); informationSets.set(key, group); }
      let value = 0;
      for (const group of informationSets.values()) value += Math.max(...group[0].state.actions().map(action => response(group.map(w => ({ state: w.state.child(action), probability: w.probability })), target)));
      return value;
    }
    return belief[0].state.actions().reduce((sum, action, i) => sum + response(belief.map(w => ({ state: w.state.child(action), probability: w.probability * policy(w.state)[i] })).filter(w => w.probability > 0), target), 0);
  };
  const value = new Array<number>(players).fill(0);
  worlds.forEach(w => expected(w).forEach((v, p) => { value[p] += v; }));
  const bestResponse = Array.from({ length: players }, (_, p) => response(worlds, p));
  const nashConv = bestResponse.reduce((sum, v, p) => sum + Math.max(0, v - value[p]), 0);
  return { value, bestResponse, nashConv, exploitability: players === 2 ? nashConv / 2 : null, evaluatedStates: visits };
}

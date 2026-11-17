import type { GameState } from '../solver/game';

/** A neutral initialization over action families, not a poker chart or a recommended strategy.
 * Adding another raise size must not by itself add probability to aggregate raising.
 */
export function practicePolicyPrior(state:Pick<GameState,'actions'>):number[]{
  const actions=state.actions(),families=actions.map(a=>a.startsWith('r:')?'raise':a);
  const distinct=new Set(families);
  return families.map(f=>1/distinct.size/families.filter(other=>other===f).length);
}

import type {HoldemConfig,HoldemState} from '../../src/solver/holdem';
import type {GameState} from '../../src/solver/game';
import {contextKey,semanticSlots} from '../solver-accuracy-public-context/context';
import type {Descriptor} from './baselines';
/** A value-estimator view, not an acting policy: utility target's sampled
 * private cards plus current visible/public state. Never future board or
 * other players' cards. Regret/policy information keys are unchanged. */
export function publicTargetDescriptor(config:HoldemConfig,target:number){return(state:GameState,_key:string,actions:readonly string[]):Descriptor=>{const h=Reflect.get(state,'state') as HoldemState;if(!h)throw Error('Missing target value observation seam');const o={player:h.player,own:h.deal.holes[target],board:h.deal.visibleBoard(h.data.street),history:h.data.history,actions,betting:h.data},map=semanticSlots(config,o);return{key:'updater-value-v2:'+contextKey(config,o,map.slots),labels:map.slots,indices:actions.map(a=>map.actual.indexOf(a))};};}

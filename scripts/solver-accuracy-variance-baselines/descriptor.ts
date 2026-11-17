import type {HoldemConfig,HoldemState} from '../../src/solver/holdem';
import type {GameState} from '../../src/solver/game';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {contextKey,semanticSlots} from '../solver-accuracy-public-context/context';
import type {Descriptor} from './baselines';
/** Generalized value baselines only. Exact-regret keys need not be merged.
 * Reads the current acting player's own cards and visible/public state. */
export function publicValueDescriptor(config:HoldemConfig){return(state:GameState,_key:string,actions:readonly string[]):Descriptor=>{const h=Reflect.get(state,'state') as HoldemState;if(!h)throw Error('Missing public value observation seam');const o=publicObservation(h,actions),m=semanticSlots(config,o);return{key:'public-value-v1:'+contextKey(config,o,m.slots),labels:m.slots,indices:actions.map(a=>m.actual.indexOf(a))};};}

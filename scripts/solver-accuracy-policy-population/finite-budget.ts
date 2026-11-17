import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import {root,legal} from '../solver-accuracy-root-index/reference-repair';
import {FiniteRiverResponses} from './finite-responses';
import type {FiniteLimits} from './finite-responses';
import {finiteTrace,referenceObservation} from './finite-poker-adapter';
import {PublicOwnTrace} from './public-trace';
import type {TraceLimits} from './public-trace';

/** One absolute performance.now deadline, including construction, all tensor
 * work, component lookup and original response passes. Cooperative only. */
export function finiteBudgetContext(f:Fixture,deadline:number,gameLimits:Partial<FiniteLimits>={},traceLimits:Partial<TraceLimits>={}) {
 if(typeof deadline!=='number'||Number.isNaN(deadline))throw Error('Invalid finite job deadline');
 const game=new FiniteRiverResponses(f,{...gameLimits,deadline}),base=finiteTrace(game.fixture),s=root(game.fixture);
 const o=referenceObservation(game.fixture,s,game.fixture.ranges[s.actor][0],legal(game.fixture,s));
 const trace=new PublicOwnTrace(base.config,o.betting,base.rootBoard,{...traceLimits,deadline});
 return Object.freeze({game,trace,deadline});
}

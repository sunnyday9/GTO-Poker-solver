import {createHash} from 'node:crypto';
import {card} from '../../src/solver/cards';
import type {GeneralSolver} from '../../src/solver/general-solver';
import type {OutcomeCfr} from '../../src/solver/outcome-cfr';
import type {ResponseRow} from '../solver-accuracy-policy-population/finite-responses';

/** Research fingerprint includes both numeric trainer and world/action RNG /
 * updater clocks. Elapsed time and derived public caches are not strategy. */
export function solverFingerprint(solver:GeneralSolver) {
 const trainer=Reflect.get(solver,'trainer')as OutcomeCfr;
 return createHash('sha256').update(JSON.stringify({trainer:trainer.checkpoint(),worldRng:Reflect.get(solver,'rng').state,attempts:Reflect.get(solver,'attempts'),phase:Reflect.get(solver,'phase'),externalUpdates:Reflect.get(solver,'externalUpdates'),outcomeUpdates:Reflect.get(solver,'outcomeUpdates')})).digest('hex');
}
export function captureSolverPolicies(solver:GeneralSolver,templates:readonly(readonly ResponseRow[])[]) {
 const before=solverFingerprint(solver),board=solver.model.board.map(card);
 const rows=templates.map((rs,p)=>rs.map(r=>({history:[...r.history],own:[...r.own],actions:[...r.actions],frequencies:solver.policyAt(p,r.own.map(card),board,r.history,r.actions).frequencies})));
 if(solverFingerprint(solver)!==before)throw Error('Observation mutated the sampled solver');
 return rows;
}

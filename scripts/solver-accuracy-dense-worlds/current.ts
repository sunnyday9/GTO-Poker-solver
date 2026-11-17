import {generalInformationKey} from '../../src/solver/general-solver';
import type {GeneralSolver} from '../../src/solver/general-solver';
import type {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {card} from '../../src/solver/cards';
import type {ResponseRow} from '../solver-accuracy-policy-population/finite-responses';
import {solverFingerprint} from './observe';
/** Diagnostic regret-matching profile, distinct from deployed average output. */
export function captureSolverCurrent(solver:GeneralSolver,templates:readonly(readonly ResponseRow[])[]) {
 if(Reflect.get(solver,'vector'))throw Error('Current sampler capture excludes heads-up vector dispatch');
 const before=solverFingerprint(solver),trainer=Reflect.get(solver,'trainer')as OutcomeCfr,board=solver.model.board.map(card);
 const result=templates.map((rs,p)=>rs.map(r=>{const node=trainer.nodes.get(generalInformationKey(p,r.own.map(card),board,r.history));if(node&&(node.actions.length!==r.actions.length||node.actions.some((a,i)=>a!==r.actions[i])))throw Error('Current diagnostic menu mismatch');const values=r.actions.map((_,a)=>Math.max(0,node?.regrets[a]??0)),sum=values.reduce((s,v)=>s+v,0);return {history:[...r.history],own:[...r.own],actions:[...r.actions],frequencies:values.map(v=>sum?v/sum:1/values.length)};}));
 if(solverFingerprint(solver)!==before)throw Error('Current capture mutated sampled solver');return result;
}

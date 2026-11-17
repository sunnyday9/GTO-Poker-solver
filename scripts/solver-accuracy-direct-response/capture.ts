import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {FiniteRiverResponses,responseKey} from '../solver-accuracy-policy-population/finite-responses';
import type {ResponseRow} from '../solver-accuracy-policy-population/finite-responses';
import {finiteTrace,referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
import {FrozenFinitePolicy} from './frozen-policy';

/** Enumerate every row of one fixed source profile, not sampled trajectories. */
export function capturePolicies(game:FiniteRiverResponses,reader:PolicyReader) {
 const f=game.fixture,trace=finiteTrace(f),tables=f.stacks.map(()=>new Map<string,ResponseRow>());
 const evaluation=game.evaluate((s,h,a)=>{
  const o=trace.trace(referenceObservation(f,s,h,a)).current;
  const frequencies=reader.policyAtPublic?reader.policyAtPublic(o).frequencies:reader.policyAt(o.player,o.own,o.board,o.history,o.actions).frequencies;
  const row={history:[...s.history],own:[...h.cards],actions:[...a],frequencies:[...frequencies]},key=responseKey(s.history,h.cards),old=tables[s.actor].get(key);
  if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('Source profile changed while capturing');
  tables[s.actor].set(key,row);return frequencies;
 });
 const policies=tables.map((table,p)=>new FrozenFinitePolicy(trace,p,[...table.values()]));
 return {policies,evaluation};
}

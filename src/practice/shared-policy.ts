import { GeneralSolver, GENERAL_ENGINE, GENERAL_BUDGET } from '../solver/general-solver';
import { generalValuation } from '../solver/general-position';
import { Random } from '../solver/game';
import { beliefPriors,conditionBelief,validateBelief } from './belief';
import type { RangePriors } from '../solver/session-solver';
import type { ActorQuery } from './session';
import type { PolicyReply } from './policy';
import {effectiveBettingRules} from '../solver/holdem';

export const SHARED_PRACTICE_REVISION='shared-general-profile-v9' as const;
const key=(cards:readonly number[])=>[...cards].sort((a,b)=>a-b).join(',');
/** Exactly the standalone solver's public joint profile; own cards only select a result row. */
export function computeSharedPolicy(query:ActorQuery,milliseconds=5000,maxUpdates=100000):PolicyReply{
  if(!Number.isSafeInteger(milliseconds)||milliseconds<50||milliseconds>30000)throw new Error('Practice compute budget must be50–30000ms.');
  const started=performance.now(),deadline=started+milliseconds;
  let priors:RangePriors=beliefPriors(query.belief,query.model.actors.length);
  if(query.belief)validateBelief(query.belief,priors.length,query.model.data.history.slice(0,query.belief.history.length),query.belief.cursor,query.objective);
  let cursor=query.belief?.cursor??0;
  for(let i=0;i<(query.pending?.length??0);i++){
    const event=query.pending![i];if(event.model.cursor!==cursor||event.action!==event.model.recordedAction)throw new Error('Incomplete public action history.');
    if(effectiveBettingRules(event.model.config)!==effectiveBettingRules(query.model.config))throw new Error('Public history uses incompatible betting rules.');
    const remaining=(query.pending?.length??0)-i+1,ms=Math.max(1,Math.floor((deadline-performance.now())/remaining));
    const publicSolve=new GeneralSolver(event.model,priors,{seed:event.seed,maxMs:ms,maxUpdates,maxInformationSets:GENERAL_BUDGET.maxInformationSets},generalValuation(event.model,query.objective,query.payouts));
    while(publicSolve.step()){}
    const rows=new Map(publicSolve.rootPolicies().map(r=>[key(r.cards),r]));
    const belief=conditionBelief(priors,event.model,event.action,query.objective,cards=>{const row=rows.get(key(cards));return row?row.frequencies[row.actions.indexOf(event.action)]??0:0;});
    priors=beliefPriors(belief,priors.length);cursor++;
  }
  if(cursor!==query.model.cursor)throw new Error('Public belief does not reach this decision.');
  const available=Math.floor(deadline-performance.now());if(available<1)throw new Error('Public history exhausted the decision budget.');
  const solver=new GeneralSolver(query.model,priors,{seed:query.seed,maxMs:available,maxUpdates,maxInformationSets:GENERAL_BUDGET.maxInformationSets},generalValuation(query.model,query.objective,query.payouts));
  while(solver.step()){}
  const diagnostics=solver.diagnostics();if(!diagnostics.updates)throw new Error('The solver completed no training updates; increase the compute budget.');
  const row=solver.rootPolicy(query.own),distribution=row.actions.map((id,i)=>({id,frequency:row.frequencies[i]}));
  const action=distribution[new Random(query.seed+104729).choose(row.frequencies)].id;
  const rows=new Map(solver.rootPolicies().map(r=>[key(r.cards),r]));
  const belief=conditionBelief(priors,query.model,action,query.objective,cards=>{const r=rows.get(key(cards));return r?r.frequencies[r.actions.indexOf(action)]??0:0;});
  return{identity:query.identity,action,belief,record:{engine:GENERAL_ENGINE,revision:SHARED_PRACTICE_REVISION,bettingRules:effectiveBettingRules(query.model.config),objective:query.objective,episodes:diagnostics.updates,passes:diagnostics.updates/diagnostics.rootTotal,elapsedMs:Math.round(performance.now()-started),rootVisits:row.updates,fallback:diagnostics.continuationFallbackRate,rangeCoverage:diagnostics.rootCoverage,quality:'unmeasured',distribution,
    solver:{coverageBasis:diagnostics.coverageBasis,budgetMs:milliseconds,informationSets:diagnostics.informationSets,rootCovered:diagnostics.rootCovered,rootTotal:diagnostics.rootTotal,phase:diagnostics.phase,traversal:diagnostics.traversal,selectedRowSource:row.source}}};
}

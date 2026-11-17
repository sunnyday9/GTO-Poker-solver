import { MultiStreetDecisionSolver } from '../solver/session-solver';
import { icmEquities } from '../solver/icm';
import { Random } from '../solver/game';
import type { TerminalValuation } from '../solver/tournament-value';
import type { ActorQuery, PolicyRecord } from './session';
import { beliefPriors,conditionBelief,validateBelief } from './belief';
import type { PublicBelief } from './belief';
import type { DecisionModel } from '../analysis/session-model';
import type { RangePriors } from '../solver/session-solver';
import { cardText } from '../solver/cards';
import { handClassFor } from '../domain/range';
import { practicePolicyPrior } from './policy-prior';
import {effectiveBettingRules} from '../solver/holdem';

export interface PolicyReply { identity: string; action: string; record: PolicyRecord;belief:PublicBelief }
import { icmValues } from '../solver/final-table-value';
export { icmValues } from '../solver/final-table-value';
function valuationFor(model:DecisionModel,query:Pick<ActorQuery,'objective'|'payouts'>):TerminalValuation|undefined{
  const base=icmEquities(model.config.stacks,query.payouts);
  return query.objective==='icm'?{
    descriptor:{objective:'icm',unit:'minor-currency',currency:'prize-units',method:'exact-icm',bounty:'none',assumptions:['Fixed blinds; one-hand ICM; public action-conditioned factorized ranges; frozen public opponent policy during private response.']},
    returns:state=>icmValues(state.settle().stacks,model.config.stacks,query.payouts).map((v,i)=>v-base[i]),
  }:undefined;
}
const settings=(seed:number,steps:number)=>({seed,passes:steps,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:60000});
/** Independent of own cards. Also reconstructs public beliefs for human actions and legacy saved prefixes. */
export function preparePublicDecision(query:Omit<ActorQuery,'own'|'identity'>,steps=32,milliseconds=500):{solver:MultiStreetDecisionSolver;priors:RangePriors}{
  let priors=beliefPriors(query.belief,query.model.actors.length);
  if(query.belief)validateBelief(query.belief,priors.length,query.model.data.history.slice(0,query.belief.history.length),query.belief.cursor,query.objective);
  const solve=(model:DecisionModel,seed:number)=>{
    const s=new MultiStreetDecisionSolver(model,priors,settings(seed,steps),valuationFor(model,query),{uncappedRaises:true,sampleRootGroups:true,initialPolicy:practicePolicyPrior,integrateTerminalRoot:true}),deadline=performance.now()+milliseconds/((query.pending?.length??0)+1);
    for(let i=0;i<steps;i++){s.step();if(performance.now()>deadline)break;}return s;
  };
  let cursor=query.belief?.cursor??0;
  for(const event of query.pending??[]){
    if(event.model.cursor!==cursor||event.action!==event.model.recordedAction)throw new Error('Incomplete public action history.');
    if(effectiveBettingRules(event.model.config)!==effectiveBettingRules(query.model.config))throw new Error('Public history uses incompatible betting rules.');
    const s=solve(event.model,event.seed);
    const belief=conditionBelief(priors,event.model,event.action,query.objective,cards=>{const row=s.rootPolicy(cards),index=row.actions.indexOf(event.action);if(index<0)throw new Error('Observed action is missing from public tree.');return row.frequencies[index];});
    priors=beliefPriors(belief,priors.length);cursor++;
  }
  if(cursor!==query.model.cursor)throw new Error('Public belief does not reach this decision.');
  return {solver:solve(query.model,query.seed),priors};
}
export function computePolicy(query:ActorQuery, steps=32, milliseconds=1000):PolicyReply{
  const started=performance.now();
  const {model}=query;
  const publicDecision=preparePublicDecision(query,steps,milliseconds/2),priors=publicDecision.priors.map(r=>r.map(h=>({cards:[...h.cards],weight:h.weight})));
  // The actor can condition its response on its own cards; opponents remain fixed to a public full-range model.
  priors[model.actor]=[{cards:[...query.own],weight:1}];
  const solver=new MultiStreetDecisionSolver(model,priors,settings(query.seed,steps),valuationFor(model,query),{uncappedRaises:true,initialPolicy:practicePolicyPrior,integrateTerminalRoot:true,trainingPlayer:model.actor,opponentPolicy:s=>publicDecision.solver.trainer.policy(s),opponentCoverage:s=>publicDecision.solver.trainer.hasCoverage(s)});
  solver.trainer.restore(publicDecision.solver.trainer.checkpoint());
  const deadline=performance.now()+milliseconds/2;
  for(let i=0;i<steps;i++){solver.step();if(performance.now()>deadline)break;}
  const result=solver.result('iteration-budget'),row=result.node.rows.find(r=>r.trained);
  if(!row)throw new Error('No trained policy at this decision.');
  const distribution=row.actions.map(a=>({id:a.id,frequency:a.frequency}));
  if(!distribution.length||distribution.some(a=>!Number.isFinite(a.frequency)||a.frequency<0)||Math.abs(distribution.reduce((s,a)=>s+a.frequency,0)-1)>1e-8)throw new Error('Invalid policy distribution.');
  const action=distribution[new Random(query.seed+104729).choose(distribution.map(a=>a.frequency))].id;
  const rootKey=model.board.length?[...query.own].sort((a,b)=>a-b).join(','):handClassFor(query.own.map(cardText));
  const rootVisits=solver.trainer.nodes.get(`root:${rootKey}`)?.visits??0;
  const belief=conditionBelief(publicDecision.priors,model,action,query.objective,cards=>{const row=publicDecision.solver.rootPolicy(cards);return row.frequencies[row.actions.indexOf(action)];});
  const rangeCoverage=publicDecision.solver.priors[model.actor].reduce((sum,h)=>sum+(publicDecision.solver.rootPolicy(h.cards).covered?h.weight:0),0);
  return {identity:query.identity,action,belief,record:{engine:'outcome-cfr-abstract-v1',revision:'public-belief-terminal-root-v3',bettingRules:effectiveBettingRules(model.config),rangeCoverage,objective:query.objective,episodes:result.episodes,passes:result.passes,elapsedMs:Math.round(performance.now()-started),fallback:result.continuationFallbackRate,rootVisits,quality:'unmeasured',distribution}};
}

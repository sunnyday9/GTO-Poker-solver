import type { Hand } from '../domain/types';
import { handIdentity } from './hand-analysis';
import { compileDecisions } from './session-model';
import { normalizeSessionSettings } from './session-settings';
import { validateObjective } from './objective';
import { card,validateCards } from '../solver/cards';
import { HoldemState } from '../solver/holdem';
import { publicDeal } from './session-model';
import { handClassFor } from '../domain/range';
import type { SessionJob,SessionJobSummary } from './session-contract';
import type { NodeStrategy } from '../solver/node-strategy';
export function validateNode(node:NodeStrategy,board:readonly string[],players:number):void{
  const finite=(n:number)=>Number.isFinite(n),amount=(n:number)=>Number.isSafeInteger(n)&&n>=0;
  if(!node||!['decision','terminal','unreachable'].includes(node.status)||!Number.isInteger(node.player)||node.player< -1||node.player>=players||!amount(node.pot)||node.remaining.length!==players||node.roundBets.length!==players||!node.remaining.every(amount)||!node.roundBets.every(amount)||!finite(node.reachProbability)||node.reachProbability<0||node.reachProbability>1.000001)throw new Error('Invalid strategy state.');
  const action=(id:string)=>typeof id==='string'&&/^(fold|check|call|r:[1-9]\d*)$/.test(id);
  if(!Array.isArray(node.path)||node.path.length>512||!node.path.every(action)||!Array.isArray(node.actions)||node.actions.length>30||new Set(node.actions.map(a=>a.id)).size!==node.actions.length||node.actions.some(a=>!action(a.id)||typeof a.label!=='string'||a.label.length>128||!/^#[\da-f]{6}$/i.test(a.color)))throw new Error('Invalid strategy actions.');
  if(!Array.isArray(node.rows)||node.rows.length>1326)throw new Error('Invalid strategy rows.');
  const seen=new Set<string>();
  for(const row of node.rows){
    const cards=typeof row.hand==='string'?row.hand.match(/../g):null;if(!cards||cards.length!==2||row.hand.length!==4||handClassFor(cards)!==row.handClass)throw new Error('Invalid strategy hand.');
    validateCards([...board,...cards].map(card));const key=[...cards].sort().join('');if(seen.has(key))throw new Error('Duplicate strategy hand.');seen.add(key);
    if(typeof row.trained!=='boolean'||!finite(row.probability)||row.probability<0||row.probability>1.000001||row.actions.length!==node.actions.length||row.actions.some((a,i)=>a.id!==node.actions[i].id||!finite(a.frequency)||a.frequency<0||a.frequency>1.000001||!finite(a.ev)||(a.standardError!=null&&(!finite(a.standardError)||a.standardError<0)))||Math.abs(row.actions.reduce((s,a)=>s+a.frequency,0)-1)>1e-6)throw new Error('Invalid strategy probabilities or values.');
  }
  if(node.rows.length&&Math.abs(node.rows.reduce((s,r)=>s+r.probability,0)-1)>1e-6)throw new Error('Invalid conditional range weights.');
  if(node.rangeCombos&&(!Array.isArray(node.rangeCombos)||node.rangeCombos.length>1326||node.rangeCombos.some(r=>typeof r.hand!=='string'||r.hand.length!==4||handClassFor(r.hand.match(/../g)??[])!==r.handClass)))throw new Error('Invalid range coverage.');
}
/** Checks shape and source context; it does not certify strategic accuracy or supplied quality metrics. */
export function validateSnapshot(hand:Hand,input:unknown,pauseActive=false):SessionJob{
  const job=structuredClone(input) as SessionJob;
  if(!job||job.schema!=='riverlab.session-job.v1'||!/^[a-f0-9]{64}$/.test(job.id)||job.handId!==hand.id||job.handIdentity!==handIdentity(hand)||!['queued','running','completed','cancelled','error'].includes(job.state))throw new Error('Saved study belongs to a different hand or unsupported format.');
  job.settings=normalizeSessionSettings(job.settings);job.objective=validateObjective(hand,job.objective);
  if(typeof job.createdAt!=='string'||!Number.isFinite(Date.parse(job.createdAt))||typeof job.updatedAt!=='string'||!Number.isFinite(Date.parse(job.updatedAt))||typeof job.progress!=='string'||job.progress.length>2000||!Array.isArray(job.events??[])||(job.events??[]).some(e=>typeof e.at!=='string'||typeof e.message!=='string'||typeof e.type!=='string'))throw new Error('Invalid saved study metadata.');
  const compiled=compileDecisions(hand),models=new Map(compiled.decisions.map(m=>[String(m.cursor),m]));
  if(!job.results||Array.isArray(job.results)||Object.keys(job.results).length>compiled.decisions.length||!Array.isArray(job.issues)||job.issues.length>2000||job.totalDecisions!==hand.events.filter(e=>['fold','check','call','bet','raise'].includes(e.kind)).length)throw new Error('Invalid saved decision coverage.');
  for(const [cursor,result]of Object.entries(job.results)){
    const model=models.get(cursor);if(!model||JSON.stringify(result.model)!==JSON.stringify(model)||!['riverlab.session-decision.v1','riverlab.session-decision.v2'].includes(result.schema)||!['outcome-cfr-abstract-v1','range-vector-ts-cfr-v1'].includes(result.engine))throw new Error('Saved decision does not match the recorded public state.');
    if(result.node.player!==model.actor||result.node.path.length||!Number.isFinite(result.maxStandardError??0)||!Number.isFinite(result.continuationFallbackRate)||result.continuationFallbackRate<0||result.continuationFallbackRate>1)throw new Error('Invalid saved decision metadata.');
    if(result.settlementRules!==undefined&&!['contribution-tiers-v1','eligible-pots-v2'].includes(result.settlementRules))throw new Error('Invalid saved settlement rules.');
    if(job.objective.kind==='icm'&&(result.schema!=='riverlab.session-decision.v2'||result.utility?.unit!=='minor-currency'||result.utility.currency!==job.objective.currency||result.utility.bounty!==job.objective.bounty.kind||result.engine!=='outcome-cfr-abstract-v1'))throw new Error('Saved utility units do not match the objective.');
    if(job.objective.kind==='chip-ev'&&result.utility&&result.utility.unit!=='chips')throw new Error('Saved utility units do not match the objective.');
    validateNode(result.node,model.board,model.actors.length);
    const state=new HoldemState(model.config,publicDeal(model.actors.length,model.board),model.data);
    if(result.node.status!=='decision'||result.node.pot!==state.pot||JSON.stringify(result.node.remaining)!==JSON.stringify(model.data.remaining)||JSON.stringify(result.node.roundBets)!==JSON.stringify(model.data.roundBets))throw new Error('Saved strategy state does not match its recorded decision.');
    for(const key of ['episodes','passes','informationSets','elapsedMs','samplesPerAction','minEffectiveSamples']as const)if(!Number.isFinite(result[key])||result[key]<0)throw new Error('Invalid saved sampling diagnostics.');
    if(result.utility&&(result.utility.objective!==job.objective.kind||!Array.isArray(result.utility.assumptions)||result.utility.assumptions.some(a=>typeof a!=='string')))throw new Error('Invalid saved valuation metadata.');
    if(result.exact&&(!Number.isFinite(result.exact.iterations)||!Number.isFinite(result.exact.exploitability)||result.exact.iterations<0||result.exact.exploitability<0))throw new Error('Invalid supplied river diagnostics.');
  }
  // A transport snapshot cannot restart work merely because its exported state was running.
  if(pauseActive&&(job.state!=='completed'||Object.keys(job.results).length!==job.totalDecisions||job.issues.length)){job.state='cancelled';job.progress='Restored study is paused';}
  return job;
}
export function summarizeJob(j:SessionJob):SessionJobSummary{return {id:j.id,handId:j.handId,state:j.state,createdAt:j.createdAt,updatedAt:j.updatedAt,currentCursor:j.currentCursor,progress:j.progress,error:j.error,totalDecisions:j.totalDecisions,attempt:j.attempt,priority:j.priority,trainingCheckpoint:j.trainingCheckpoint,checkpointWarning:j.checkpointWarning,settings:j.settings,completedDecisions:Object.keys(j.results).length,objectiveKind:j.objective?.kind??'chip-ev',currency:j.objective?.kind==='icm'?j.objective.currency:undefined};}

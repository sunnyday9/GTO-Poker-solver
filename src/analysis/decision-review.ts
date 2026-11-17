import type { Hand,Street } from '../domain/types';
import { isDecision } from '../domain/types';
import { handBlindLevel } from '../domain/blinds';
import { handClassFor } from '../domain/range';
import { handIdentity } from './hand-analysis';
import { compileDecisions,recordedAction } from './session-model';
import { validateObjective,CHIP_EV } from './objective';
import type { AnalysisObjective } from './objective';
import { normalizeSessionSettings } from './session-settings';
import type { SessionSettings } from './session-settings';
import type { SessionJob } from './session-contract';
import { bbAction,bbEventText } from '../ui/bb-units';

export type ReviewStatus='ready'|'waiting'|'unavailable';
export interface ReviewRequest {objective:AnalysisObjective;settings:SessionSettings}
export interface ReviewAction {id:string;label:string;frequency:number;ev:number;standardError:number|null}
export interface ReviewStudy {id:string;objective:AnalysisObjective;settings:SessionSettings;updatedAt:string;restoredAt?:string}
export interface DecisionReviewRow {
  handId:string;tournamentId:string;title:string;timestampLocal:string;demo:boolean;sourceHash:string;parserVersion:string;
  cursor:number;street:Street;hero:string;cards:string[];board:string[];bigBlind:number;recordedAction:string;recordedLabel:string;
  status:ReviewStatus;reason:string;evUnit:string;study?:ReviewStudy;
  frequency:number|null;recordedEv:number|null;highestEv:number|null;gap:number|null;highestAction:string|null;highestLabel:string|null;
  actions:ReviewAction[];engine?:string;quality?:string;fallback:number|null;minimumSamples:number|null;phase?:string;jobState?:SessionJob['state'];
}
const comboKey=(cards:readonly string[])=>handClassFor(cards)?[...cards].sort().join(''):null;
const amount=(n:number)=>Number.isFinite(n);

/** Read-only review of hero information available before each recorded action. No showdown-card inference. */
export function reviewHand(hand:Hand,job?:SessionJob,request?:ReviewRequest):DecisionReviewRow[]{
  if(!hand.hero)return [];
  const compiled=compileDecisions(hand),models=new Map(compiled.decisions.map(m=>[m.cursor,m]));
  let objective:AnalysisObjective|undefined,study:ReviewStudy|undefined,incompatible='';
  try{
    objective=validateObjective(hand,request?.objective??job?.objective??CHIP_EV);
    if(job){
      if(job.handId!==hand.id||job.handIdentity!==handIdentity(hand))throw new Error('Study belongs to a different source hand.');
      const actual=validateObjective(hand,job.objective??CHIP_EV),settings=normalizeSessionSettings(job.settings);
      if(JSON.stringify(actual)!==JSON.stringify(objective)||(request&&JSON.stringify(settings)!==JSON.stringify(normalizeSessionSettings(request.settings))))throw new Error('Study settings changed; matching results are unavailable.');
      study={id:job.id,objective:actual,settings,updatedAt:job.updatedAt,restoredAt:job.restoredAt};
    }
  }catch(e){incompatible=e instanceof Error?e.message:String(e);}
  return hand.events.flatMap((event,cursor)=>{
    if(!isDecision(event)||event.player!==hand.hero)return [];
    const model=models.get(cursor),bigBlind=model?.config.bigBlind??handBlindLevel(hand).bigBlind,recorded=recordedAction(event);
    const cards=hand.events.slice(0,cursor).findLast(e=>e.kind==='deal'&&e.player===hand.hero)?.cards??[];
    const row:DecisionReviewRow={handId:hand.id,tournamentId:hand.tournamentId,title:hand.title,timestampLocal:hand.timestampLocal,demo:hand.demo,sourceHash:hand.sourceHash,parserVersion:hand.parserVersion,cursor,street:event.street,hero:hand.hero!,cards:[...cards],board:model?.board??[],bigBlind,recordedAction:recorded,recordedLabel:bbEventText(event,bigBlind).replace(`${hand.hero}: `,''),status:'unavailable',reason:'',evUnit:objective?.kind==='icm'?objective.currency:'BB',study,frequency:null,recordedEv:null,highestEv:null,gap:null,highestAction:null,highestLabel:null,actions:[],fallback:null,minimumSamples:null,jobState:job?.state};
    const unavailable=(reason:string,status:ReviewStatus='unavailable')=>[{...row,status,reason}];
    if(incompatible)return unavailable(incompatible);
    if(!model)return unavailable('Recorded public state is unsupported.');
    const result=job?.results[String(cursor)];
    if(!result)return unavailable(job&&['cancelled','error','completed'].includes(job.state)?'This decision has no saved result.':'Waiting for this decision to finish.',job&&['cancelled','error','completed'].includes(job.state)?'unavailable':'waiting');
    if(!['riverlab.session-decision.v1','riverlab.session-decision.v2'].includes(result.schema)||!['outcome-cfr-abstract-v1','range-vector-ts-cfr-v1'].includes(result.engine))return unavailable('Unsupported computed strategy format.');
    if(JSON.stringify(result.model)!==JSON.stringify(model)||result.node?.player!==model.actor||!Array.isArray(result.node.path)||result.node.path.length||result.node.status!=='decision'||result.node.pot!==model.data.committed.reduce((s,n)=>s+n,0)||JSON.stringify(result.node.remaining)!==JSON.stringify(model.data.remaining)||JSON.stringify(result.node.roundBets)!==JSON.stringify(model.data.roundBets)||!Array.isArray(result.node.rows)||!Array.isArray(result.node.actions))return unavailable('Saved strategy does not match this public decision.');
    if(objective?.kind==='icm'?(result.schema!=='riverlab.session-decision.v2'||result.utility?.unit!=='minor-currency'||result.utility.currency!==objective.currency||result.utility.objective!=='icm'||result.utility.bounty!==objective.bounty.kind):(result.utility&&result.utility.unit!=='chips'))return unavailable('Saved strategy utility units do not match its objective.');
    const key=comboKey(cards);if(!key)return unavailable('Hero cards were not recorded before this action.');
    if(cards.some(c=>model.board.includes(c)))return unavailable('Known cards conflict with the public board.');
    const matches=result.node.rows.filter(r=>typeof r.hand==='string'&&comboKey(r.hand.match(/../g)??[])===key),nodeActions=result.node.actions;
    if(!matches.length)return unavailable('Hero combo is outside the computed range.');
    if(matches.length!==1)return unavailable('Saved strategy contains duplicate hero combos.');
    const combo=matches[0];if(!combo.trained||!amount(combo.probability)||combo.probability<=0||combo.probability>1.000001)return unavailable('Hero combo has no trained positive-weight strategy.');
    if(combo.handClass!==handClassFor(cards)||!Array.isArray(combo.actions))return unavailable('Saved hero probabilities or EVs are invalid.');
    if(!nodeActions.length||new Set(nodeActions.map(a=>a.id)).size!==nodeActions.length||nodeActions.some(a=>typeof a.label!=='string')||combo.actions.length!==nodeActions.length||new Set(combo.actions.map(a=>a.id)).size!==combo.actions.length||combo.actions.some(a=>!nodeActions.some(n=>n.id===a.id)||!amount(a.frequency)||a.frequency<0||a.frequency>1||!amount(a.ev)||(a.standardError!=null&&(!amount(a.standardError)||a.standardError<0)))||Math.abs(combo.actions.reduce((s,a)=>s+a.frequency,0)-1)>1e-6)return unavailable('Saved hero probabilities or EVs are invalid.');
    const played=combo.actions.find(a=>a.id===recorded);if(!played)return unavailable('Recorded bet size is absent from this study.');
    const divisor=objective?.kind==='icm'?100:bigBlind;
    row.actions=combo.actions.map(a=>({id:a.id,label:bbAction(nodeActions.find(n=>n.id===a.id)!,bigBlind),frequency:a.frequency,ev:a.ev/divisor,standardError:a.standardError==null?null:a.standardError/divisor}));
    const highest=row.actions.reduce((a,b)=>b.ev>a.ev?b:a),actual=row.actions.find(a=>a.id===recorded)!;
    if(!Number.isFinite(highest.ev-actual.ev))return unavailable('Saved hero probabilities or EVs are invalid.');
    return [{...row,status:'ready' as const,frequency:actual.frequency,recordedEv:actual.ev,highestEv:highest.ev,gap:Math.max(0,highest.ev-actual.ev),highestAction:highest.id,highestLabel:highest.label,engine:result.engine,quality:result.equilibriumQuality,phase:result.phase,fallback:Number.isFinite(result.continuationFallbackRate)&&result.continuationFallbackRate>=0&&result.continuationFallbackRate<=1?result.continuationFallbackRate:null,minimumSamples:Number.isFinite(result.minEffectiveSamples)&&result.minEffectiveSamples>=0?result.minEffectiveSamples:null}];
  });
}

export interface ReviewFilters {demo:boolean;tournamentId:string;street:Street|'all';status:ReviewStatus|'all';unit:string;sort:'recent'|'gap'|'frequency'}
export function selectReviewRows(rows:DecisionReviewRow[],filters:ReviewFilters){
  const filtered=rows.filter(r=>r.demo===filters.demo&&(filters.tournamentId==='all'||r.tournamentId===filters.tournamentId)&&(filters.street==='all'||r.street===filters.street)&&(filters.status==='all'||r.status===filters.status)&&(filters.unit==='all'||r.evUnit===filters.unit));
  const units=new Set(filtered.map(r=>r.evUnit)),canSortGap=units.size===1,sort=filters.sort==='gap'&&!canSortGap?'recent':filters.sort;
  const recent=(a:DecisionReviewRow,b:DecisionReviewRow)=>b.timestampLocal.localeCompare(a.timestampLocal)||b.handId.localeCompare(a.handId)||a.cursor-b.cursor;
  filtered.sort((a,b)=>sort==='gap'?(b.gap??-Infinity)-(a.gap??-Infinity)||recent(a,b):sort==='frequency'?(a.frequency??Infinity)-(b.frequency??Infinity)||recent(a,b):recent(a,b));
  return {rows:filtered,canSortGap,sort};
}
/** Normalize by each row's hand and objective; deliberately provides no session EV-loss total. */
export function exportDecisionReview(rows:DecisionReviewRow[],filters:ReviewFilters){
  const studies=[...new Map(rows.filter(r=>r.study).map(r=>[r.study!.id,{...r.study!,handId:r.handId}])).values()];
  return {schema:'riverlab.decision-review.v1',generatedAt:new Date().toISOString(),filters,metric:'Within-study maximum action EV minus recorded-action EV; not total session loss or exploitability.',units:{betSizes:'BB at each hand blind level',ev:'each row evUnit',frequency:'probability'},studies,rows:rows.map(({study,...row})=>({...row,studyId:study?.id}))};
}

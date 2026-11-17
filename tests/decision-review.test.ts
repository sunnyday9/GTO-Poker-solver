import { describe,it,expect } from 'vitest';
import { DEMO_TEXT } from '../src/demo';
import { parseText } from '../src/domain/parser';
import { isDecision } from '../src/domain/types';
import { handIdentity } from '../src/analysis/hand-analysis';
import { compileDecisions,publicDeal } from '../src/analysis/session-model';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import { reviewHand,selectReviewRows,exportDecisionReview } from '../src/analysis/decision-review';
import type { ReviewFilters } from '../src/analysis/decision-review';
import type { SessionJob } from '../src/analysis/session-contract';
import { HoldemState } from '../src/solver/holdem';
import { actionDisplay } from '../src/solver/node-strategy';
import { handClassFor } from '../src/domain/range';
const hand=parseText(DEMO_TEXT,'review.txt','review-source',true).hands[4],models=compileDecisions(hand).decisions;
function fixture():SessionJob{
  const now=new Date().toISOString(),job:SessionJob={schema:'riverlab.session-job.v1',id:'a'.repeat(64),handId:hand.id,handIdentity:handIdentity(hand),settings:{...DEFAULT_SESSION_SETTINGS},objective:{kind:'chip-ev'},state:'completed',createdAt:now,updatedAt:now,results:{},totalDecisions:models.length,currentCursor:null,progress:'complete',issues:[]};
  // Authored action values test report arithmetic and provenance, not solver quality.
  for(const model of models){const state=new HoldemState(model.config,publicDeal(hand.players.length,model.board),model.data),ids=[...state.actions()];if(!ids.includes(model.recordedAction))ids.push(model.recordedAction);const other=ids.find(id=>id!==model.recordedAction)!,cards=['2h','2s'];
    job.results[model.cursor]={schema:'riverlab.session-decision.v1',engine:'outcome-cfr-abstract-v1',model:structuredClone(model),node:{path:[],player:model.actor,status:'decision',reachProbability:1,pot:state.pot,remaining:[...model.data.remaining],roundBets:[...model.data.roundBets],actions:ids.map((id,i)=>actionDisplay(state,id,i)),rows:[{hand:cards.join(''),handClass:handClassFor(cards)!,probability:1,trained:true,actions:ids.map(id=>({id,frequency:id===model.recordedAction? .1:.9/(ids.length-1),ev:id===model.recordedAction?100:id===other?300:200,standardError:50}))}]},episodes:1,passes:1,informationSets:1,elapsedMs:1,samplesPerAction:2,minEffectiveSamples:2,maxStandardError:50,continuationFallbackRate:.4,phase:'sample-budget',equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation'};
  }return job;
}
const first=(j:SessionJob)=>j.results[models[0].cursor],hero=(j:SessionJob)=>first(j).node.rows[0];
function icm(job:SessionJob,currency='USD'){
  job.objective={kind:'icm',version:1,currency,field:hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[100000,60000],bounty:{kind:'none'},icmSamples:64};for(const r of Object.values(job.results)){r.schema='riverlab.session-decision.v2';r.utility={objective:'icm',unit:'minor-currency',currency,method:'exact-icm',bounty:'none',assumptions:[]};}
}
describe('hero decision review',()=>{
  it('scores exact unordered hero combos on all recorded streets using within-study EV differences',()=>{
    const rows=reviewHand(hand,fixture());expect(rows).toHaveLength(hand.events.filter(e=>isDecision(e)&&e.player===hand.hero).length);expect(rows.map(r=>r.street)).toEqual(['preflop','flop','turn','river']);expect(rows.every(r=>r.status==='ready')).toBe(true);
    expect(rows[0]).toMatchObject({frequency:.1,recordedEv:1,highestEv:3,gap:2,evUnit:'BB',bigBlind:100});expect(rows[0].actions[0].standardError).toBe(.5);expect(rows[0].cards).toEqual(['2s','2h']);
  });
  it('treats a zero-frequency action as computed and a rare highest-EV action as zero gap',()=>{
    const job=fixture(),played=hero(job).actions.find(a=>a.id===models[0].recordedAction)!;played.frequency=0;for(const a of hero(job).actions)if(a!==played)a.frequency=1/(hero(job).actions.length-1);expect(reviewHand(hand,job)[0]).toMatchObject({status:'ready',frequency:0,gap:2});played.ev=500;expect(reviewHand(hand,job)[0].gap).toBe(0);
  });
  it('never infers missing hero cards from a future deal or showdown',()=>{
    const hidden=structuredClone(hand);hidden.events=hidden.events.map(e=>e.kind==='deal'?{...e,kind:'show' as const}:e);hidden.events.push({kind:'deal',street:'river',player:'Hero',cards:['2s','2h'],text:'Late cards'});const rows=reviewHand(hidden,fixture());expect(rows.every(r=>r.status==='unavailable'&&r.reason.includes('not recorded before'))).toBe(true);
    const changed=structuredClone(hand);changed.events=changed.events.map(e=>e.kind==='show'?{...e,cards:['As','Ah']}:e);const job=fixture();expect(reviewHand(changed,job)[0]).toEqual(reviewHand(hand,job)[0]);const future=structuredClone(hand);future.events.find(e=>e.kind==='street'&&e.street==='flop')!.cards=['As','Kh','Qd'];expect(reviewHand(future,job)[0]).toEqual(reviewHand(hand,job)[0]);
  });
  it('distinguishes pending, stopped and partially completed work without losing hero decisions',()=>{
    expect(reviewHand(hand).every(r=>r.status==='waiting'&&r.gap===null)).toBe(true);const job=fixture(),one=first(job);job.results={[models[0].cursor]:one};job.state='running';let rows=reviewHand(hand,job);expect(rows.map(r=>r.status)).toEqual(['ready','waiting','waiting','waiting']);job.state='cancelled';rows=reviewHand(hand,job);expect(rows.map(r=>r.status)).toEqual(['ready','unavailable','unavailable','unavailable']);
  });
  it('rejects changed source, current budgets, objective or public state before scoring',()=>{
    const job=fixture();job.handIdentity='other';expect(reviewHand(hand,job).every(r=>r.gap===null)).toBe(true);const same=fixture();expect(reviewHand(hand,same,{objective:{kind:'chip-ev'},settings:{...same.settings,seed:987}})[0].reason).toContain('settings changed');const money=fixture();icm(money);expect(reviewHand(hand,money,{objective:{kind:'chip-ev'},settings:money.settings})[0].status).toBe('unavailable');const changedObjective=structuredClone(money.objective!);if(changedObjective.kind==='icm')changedObjective.payouts[0]++;expect(reviewHand(hand,money,{objective:changedObjective,settings:money.settings})[0].status).toBe('unavailable');first(same).model.board=['As'];expect(reviewHand(hand,same)[0].reason).toContain('public decision');
  });
  it('keeps unsupported recorded prefixes visible and handles missing hero identity',()=>{
    const changed=structuredClone(hand);changed.events[models[0].cursor].to=1;const rows=reviewHand(changed,fixture());expect(rows).toHaveLength(4);expect(rows.every(r=>r.status==='unavailable')).toBe(true);expect(reviewHand({...hand,hero:null},fixture())).toEqual([]);
  });
  it('does not invent coverage for absent, untrained, duplicate or zero-weight hero combos',()=>{
    for(const mutate of [(j:SessionJob)=>{first(j).node.rows=[];},(j:SessionJob)=>{hero(j).trained=false;},(j:SessionJob)=>{hero(j).probability=0;},(j:SessionJob)=>{first(j).node.rows.push(structuredClone(hero(j)));}]){const job=fixture();mutate(job);expect(reviewHand(hand,job)[0]).toMatchObject({status:'unavailable',frequency:null,gap:null});}
  });
  it('matches exact bet-size IDs and never substitutes the nearest size',()=>{
    const job=fixture(),old=models[0].recordedAction;for(const a of first(job).node.actions)if(a.id===old){a.id='r:9999';a.label='Raise to 9999';}hero(job).actions.find(a=>a.id===old)!.id='r:9999';expect(reviewHand(hand,job)[0].reason).toBe('Recorded bet size is absent from this study.');
  });
  it('normalizes monetary EV independently from blind level and rejects mislabeled utilities',()=>{
    const job=fixture();icm(job);expect(reviewHand(hand,job)[0]).toMatchObject({evUnit:'USD',gap:2,recordedEv:1});const differentBlind={...hand,bigBlind:999};expect(reviewHand(differentBlind,job)[0]).toMatchObject({bigBlind:100,evUnit:'USD',gap:2});first(job).utility!.currency='EUR';expect(reviewHand(hand,job)[0].reason).toContain('utility units');
  });
  it('rejects malformed probabilities and stale public blind settings before scoring',()=>{
    const job=fixture();hero(job).actions[0].frequency=2;expect(reviewHand(hand,job)[0].status).toBe('unavailable');const extreme=fixture();first(extreme).model.config.bigBlind=1;expect(reviewHand(hand,extreme)[0].status).toBe('unavailable');
  });
});
describe('report scope, sorting and export',()=>{
  const filters:ReviewFilters={demo:true,tournamentId:'all',street:'all',status:'all',unit:'all',sort:'gap'};
  it('keeps demos separate and prevents ranking incompatible EV units together',()=>{
    const a=reviewHand(hand,fixture()),cash=fixture();icm(cash);const b=reviewHand(hand,cash).map(r=>({...r,handId:r.handId+'USD',timestampLocal:'2027/01/01 00:00:00'}));let view=selectReviewRows([...a,...b],filters);expect(view.canSortGap).toBe(false);expect(view.sort).toBe('recent');expect(view.rows[0].evUnit).toBe('USD');view=selectReviewRows([...a,...b],{...filters,unit:'BB',street:'river'});expect(view.canSortGap).toBe(true);expect(view.rows).toHaveLength(1);expect(selectReviewRows(a,{...filters,demo:false}).rows).toEqual([]);
  });
  it('sorts available action gaps and frequencies with missing values last',()=>{
    const rows=reviewHand(hand,fixture());rows[0].gap=1;rows[1].gap=4;rows[2].gap=null;rows[2].frequency=null;rows[3].frequency=.001;expect(selectReviewRows(rows,filters).rows[0].gap).toBe(4);expect(selectReviewRows(rows,filters).rows.at(-1)?.gap).toBeNull();expect(selectReviewRows(rows,{...filters,sort:'frequency'}).rows[0].frequency).toBe(.001);expect(selectReviewRows(rows,{...filters,sort:'frequency'}).rows.at(-1)?.frequency).toBeNull();
  });
  it('exports objective provenance once, per-row units and no session EV-loss total',()=>{
    const result=exportDecisionReview(reviewHand(hand,fixture()),filters);expect(result.schema).toBe('riverlab.decision-review.v1');expect(result.studies).toHaveLength(1);expect(result.rows).toHaveLength(4);expect(result.rows.every(r=>r.studyId==='a'.repeat(64)&&r.evUnit==='BB')).toBe(true);expect('totalLoss' in result).toBe(false);expect(JSON.stringify(result)).not.toContain('Poker Hand #');expect(result.metric).toContain('not total session loss');
  });
});

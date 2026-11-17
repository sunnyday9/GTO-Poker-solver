import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect,vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { handIdentity } from '../src/analysis/hand-analysis';
import { compileDecisions,publicDeal } from '../src/analysis/session-model';
import { compareStudies,comparisonDetail } from '../src/analysis/study-comparison';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import { browserJobId } from '../src/analysis/session-identity';
import { HoldemState } from '../src/solver/holdem';
import type { SessionJob } from '../src/analysis/session-contract';
import type { AnalysisObjective } from '../src/analysis/objective';
import { saveImport,saveSessionSnapshot,loadSessionSnapshot } from '../src/storage';
import { loadSavedStudy } from '../src/library/saved-studies';

const parsed=parseText(DEMO_TEXT,'comparison.txt','comparison-source',true),hand=parsed.hands[4],model=compileDecisions(hand).decisions[0];
function job(seed=41):SessionJob{
  const state=new HoldemState(model.config,publicDeal(model.actors.length,model.board),model.data),now=new Date().toISOString();
  const actions=[{id:'fold',label:'Fold',color:'#34465c'},{id:'call',label:'Call 100',color:'#35634b'}];
  return {schema:'riverlab.session-job.v1',id:String(seed).padStart(64,'0'),handId:hand.id,handIdentity:handIdentity(hand),settings:{...DEFAULT_SESSION_SETTINGS,seed},objective:{kind:'chip-ev'},state:'cancelled',createdAt:now,updatedAt:now,currentCursor:null,progress:'Stopped',issues:[],totalDecisions:compileDecisions(hand).decisions.length,results:{[model.cursor]:{schema:'riverlab.session-decision.v1',engine:'outcome-cfr-abstract-v1',model:structuredClone(model),node:{path:[],player:model.actor,status:'decision',reachProbability:1,pot:state.pot,remaining:[...state.data.remaining],roundBets:[...state.data.roundBets],actions,rows:[{hand:'AsAh',handClass:'AA',probability:.9,trained:true,actions:[{id:'fold',frequency:.8,ev:10},{id:'call',frequency:.2,ev:0}]},{hand:'AdAc',handClass:'AA',probability:.1,trained:true,actions:[{id:'fold',frequency:.2,ev:0},{id:'call',frequency:.8,ev:10}]}]},episodes:2,passes:1,informationSets:2,elapsedMs:1,samplesPerAction:2,minEffectiveSamples:2,maxStandardError:0,continuationFallbackRate:0,phase:'sample-budget',equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation'}}};
}
const row=(j:SessionJob,i=0)=>j.results[model.cursor].node.rows[i];
function icm(currency='USD',payout=10000):AnalysisObjective{return {kind:'icm',version:1,currency,field:hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[payout],bounty:{kind:'none'},icmSamples:64};}
function money(j:SessionJob,objective=icm()){j.objective=objective;const result=j.results[model.cursor];result.schema='riverlab.session-decision.v2';result.utility={objective:'icm',unit:'minor-currency',currency:objective.kind==='icm'?objective.currency:'USD',method:'exact-icm',bounty:'none',assumptions:[]};}
beforeEach(()=>vi.stubGlobal('indexedDB',new IDBFactory()));afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('same-decision study comparison',()=>{
  it('changes reference weighting when A and B are swapped',()=>{
    const a=job(),b=job(42);row(b).probability=.1;row(b,1).probability=.9;row(b).actions[0].frequency=.2;row(b).actions[1].frequency=.8;row(b,1).actions[0].frequency=.4;row(b,1).actions[1].frequency=.6;
    expect(compareStudies(hand,a,b,model.cursor).distance).toBeCloseTo(.56);expect(compareStudies(hand,b,a,model.cursor).distance).toBeCloseTo(.24);
  });
  it('uses A weights on both sides and does not hide opposing per-combo changes through class averaging',()=>{
    const a=job(),b=job(42);row(b).probability=.1;row(b,1).probability=.9;[row(b).actions,row(b,1).actions]=[row(b,1).actions,row(b).actions];
    const result=compareStudies(hand,a,b,model.cursor),aa=result.classes.find(c=>c.label==='AA')!;
    expect(aa.left?.actions[0].frequency).toBeCloseTo(.74);expect(aa.right?.actions[0].frequency).toBeCloseTo(.26);expect(aa.distance).toBeCloseTo(.6);expect(result.distance).toBeCloseTo(.6);expect(result.evComparable).toBe(true);expect(result.coverage.commonCombos).toBe(2);
    expect(aa.left?.strategyEv).toBeCloseTo(8/hand.bigBlind);expect(comparisonDetail(aa,'AhAs')?.left.actions[0].frequency).toBe(.8);expect(comparisonDetail(aa,'missing')).toBeNull();
  });
  it('matches unordered combos and action IDs even when display order differs',()=>{
    const a=job(),b=job(42);row(b).hand='AhAs';b.results[model.cursor].node.actions.reverse();for(const r of b.results[model.cursor].node.rows)r.actions.reverse();
    const result=compareStudies(hand,a,b,model.cursor);expect(result.coverage.commonCombos).toBe(2);expect(result.actionSetsMatch).toBe(true);expect(result.distance).toBe(0);
  });
  it('excludes untrained, absent and zero-mass combos without inventing a fold strategy',()=>{
    const a=job(),b=job(42);row(b,1).trained=false;let result=compareStudies(hand,a,b,model.cursor);expect(result.coverage.commonCombos).toBe(1);expect(result.coverage.leftMass).toBe(.9);expect(result.classes.find(c=>c.label==='KK')?.left).toBeNull();
    row(b).probability=0;row(b,1).probability=1;result=compareStudies(hand,a,b,model.cursor);expect(result.coverage.commonCombos).toBe(0);expect(result.distance).toBeNull();expect(result.classes.every(c=>!c.left&&!c.right)).toBe(true);
  });
  it('shows missing decision checkpoints without reusing another cursor',()=>{
    const a=job(),b=job(42);b.results={};const result=compareStudies(hand,a,b,model.cursor);expect(result.status).toBe('missing-results');expect(result.missing).toEqual(['right']);expect(result.coverage.commonCombos).toBe(0);expect(result.evComparable).toBe(false);expect(()=>compareStudies(hand,a,b,-1)).toThrow('recorded betting decision');
  });
  it('keeps different action supports explicit rather than assigning zero to absent actions',()=>{
    const a=job(),b=job(42);b.results[model.cursor].node.actions=[{id:'check',label:'Check',color:'#35634b'}];for(const r of b.results[model.cursor].node.rows)r.actions=[{id:'check',frequency:1,ev:1}];
    const result=compareStudies(hand,a,b,model.cursor);expect(result.actionSetsMatch).toBe(false);expect(result.distance).toBeNull();expect(result.actions.map(a=>a.id)).toEqual(['fold','call','check']);expect(result.classes[0].right?.actions.find(a=>a.id==='fold')).toBeUndefined();
  });
  it('normalizes BB and currency independently and permits EV deltas only for identical objectives',()=>{
    const a=job(),b=job(42);money(b);let result=compareStudies(hand,a,b,model.cursor);expect(result.left.evUnit).toBe('BB');expect(result.right.evUnit).toBe('USD');expect(result.classes[0].right?.strategyEv).toBeCloseTo(.08);expect(result.evComparable).toBe(false);
    money(a);expect(compareStudies(hand,a,b,model.cursor).evComparable).toBe(true);money(b,icm('USD',20000));expect(compareStudies(hand,a,b,model.cursor).evComparable).toBe(false);money(b,icm('EUR'));expect(compareStudies(hand,a,b,model.cursor).evComparable).toBe(false);
  });
  it('rejects other hands, changed public states, malformed frequencies and wrong utility units',()=>{
    const a=job(),b=job(42);b.handIdentity='different';expect(()=>compareStudies(hand,a,b,model.cursor)).toThrow('unchanged hand');b.handIdentity=a.handIdentity;b.results[model.cursor].model.board=['As'];expect(()=>compareStudies(hand,a,b,model.cursor)).toThrow('public decision');b.results[model.cursor].model=structuredClone(model);row(b).actions[0].frequency=2;expect(()=>compareStudies(hand,a,b,model.cursor)).toThrow('probabilities');row(b).actions[0].frequency=.8;money(b);b.results[model.cursor].utility!.currency='EUR';expect(()=>compareStudies(hand,a,b,model.cursor)).toThrow('utility units');
  });
});
describe('read-only saved-study loading',()=>{
  it('explicitly refreshes a stopped cached snapshot without submitting or resuming it',async()=>{
    await saveImport({...parsed,sources:[]});const cached=job();cached.id=await browserJobId(hand,cached.settings);await saveSessionSnapshot(hand,cached);const latest={...cached,progress:'Server has newer checkpoints',updatedAt:new Date(Date.now()+1000).toISOString()};const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify(latest)));vi.stubGlobal('fetch',fetcher);expect((await loadSavedStudy(hand,cached.id,true)).progress).toBe(latest.progress);expect(fetcher).toHaveBeenCalledExactlyOnceWith(`/api/session-jobs/${cached.id}`);
  });
  it('retains a cached snapshot when an explicit refresh cannot reach the server',async()=>{
    await saveImport({...parsed,sources:[]});const cached=job();cached.id=await browserJobId(hand,cached.settings);await saveSessionSnapshot(hand,cached);vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));expect((await loadSavedStudy(hand,cached.id,true)).results).toEqual(cached.results);
  });
  it('opens a completed browser snapshot offline using no network calls',async()=>{
    await saveImport({...parsed,sources:[]});const j=job();j.id=await browserJobId(hand,j.settings);j.state='completed';await saveSessionSnapshot(hand,j);const fetcher=vi.fn().mockRejectedValue(new Error('offline'));vi.stubGlobal('fetch',fetcher);expect((await loadSavedStudy(hand,j.id)).id).toBe(j.id);expect(fetcher).not.toHaveBeenCalled();
  });
  it('fetches uncached studies using GET only, validates and caches them, and preserves the selected setup',async()=>{
    await saveImport({...parsed,sources:[]});const j=job();j.id=await browserJobId(hand,j.settings);const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify(j),{status:200,headers:{'Content-Type':'application/json'}}));vi.stubGlobal('fetch',fetcher);expect((await loadSavedStudy(hand,j.id)).results).toEqual(j.results);expect(fetcher).toHaveBeenCalledExactlyOnceWith(`/api/session-jobs/${j.id}`);expect((await loadSessionSnapshot(j.id))?.handIdentity).toBe(j.handIdentity);
  });
  it('does not accept a mismatched request ID and gives a useful unavailable message offline',async()=>{
    await saveImport({...parsed,sources:[]});const j=job();j.id='f'.repeat(64);vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify(j))));await expect(loadSavedStudy(hand,j.id)).rejects.toThrow('identity');expect(await loadSessionSnapshot(j.id)).toBeUndefined();vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));await expect(loadSavedStudy(hand,'e'.repeat(64))).rejects.toThrow('not cached');
  });
});

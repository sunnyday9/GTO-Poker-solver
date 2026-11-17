import { afterEach,describe,expect,it } from 'vitest';
import { mkdtempSync,rmSync,readFileSync,writeFileSync,existsSync,copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,sep } from 'node:path';
import { OutcomeCfr } from '../src/solver/outcome-cfr';
import { kuhn } from '../src/solver/kuhn';
import { MultiStreetDecisionSolver,initialPriors } from '../src/solver/session-solver';
import { RangeRiverSolver } from '../src/solver/range-river';
import { BrowserRiverSession } from '../src/solver/browser-session';
import { SMALL_FORM,parseSolveForm } from '../src/ui/solve-conditions';
import { compileDecisions } from '../src/analysis/session-model';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import { tournamentValuation } from '../src/solver/tournament-value';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { TrainingStore } from '../src/server/training-store';
import { JobManager } from '../src/server/job-manager';
import type { JobExecutor } from '../src/server/job-manager';
import type { SessionJob,SessionWorkerMessage } from '../src/analysis/session-contract';
import type { DecisionTrainingCheckpoint } from '../src/analysis/training-checkpoint';
import { solveSessionHand } from '../src/server/session-job';
import { rangeMatrix } from '../src/domain/range';
import { HoldemState } from '../src/solver/holdem';
import { publicDeal } from '../src/analysis/session-model';
import { actionDisplay } from '../src/solver/node-strategy';
const hands=parseText(DEMO_TEXT,'training.txt','',true).hands,hand=hands[2],model=compileDecisions(hand).decisions[0];
const settings={...DEFAULT_SESSION_SETTINGS,passes:1,evaluationSamples:2,raiseCap:1,secondsPerDecision:3600,maxNodes:100000};
const folders:string[]=[];function folder(){const path=mkdtempSync(join(tmpdir(),'riverlab-training-'));folders.push(path);return path;}
afterEach(()=>{for(const path of folders.splice(0)){if(!resolve(path).startsWith(resolve(tmpdir())+sep))throw new Error('Unexpected test path');rmSync(path,{recursive:true,force:true});}});
function checkpoint():DecisionTrainingCheckpoint{const solver=new MultiStreetDecisionSolver(model,initialPriors(hand.players.length),settings);solver.step();return {schema:'riverlab.decision-training.v1',cursor:model.cursor,engine:'outcome-cfr-abstract-v1',phase:'training',state:solver.checkpoint()};}
function manager(directory=folder()){
  const calls:{checkpoint?:DecisionTrainingCheckpoint;reply:(value:SessionWorkerMessage)=>void;exit:()=>void;cancelled:boolean}[]=[];
  const execute:JobExecutor=(_input,_cached,reply,exit,checkpoint)=>{const call={checkpoint,reply,exit,cancelled:false};calls.push(call);return {cancel:()=>{call.cancelled=true;}};};return {directory,calls,manager:new JobManager(directory,execute)};
}
describe('resumable numerical training',()=>{
  it('reuses completed sampled river decisions before restoring the unfinished river cursor',async()=>{
    const h=hands[4],models=compileDecisions(h).decisions,last=models.at(-1)!,cached:SessionJob['results']={};
    // Uniform authored policies isolate checkpoint routing, not strategic quality.
    for(const m of models.slice(0,-1)){
      const state=new HoldemState(m.config,publicDeal(h.players.length,m.board),m.data),ids=[...state.actions()];if(!ids.includes(m.recordedAction))ids.push(m.recordedAction);const actions=ids.map((id,i)=>actionDisplay(state,id,i));const combos=rangeMatrix(m.board).flatMap(c=>c.available.map(cards=>({hand:cards.join(''),handClass:c.label})));
      cached[m.cursor]={schema:'riverlab.session-decision.v2',engine:'outcome-cfr-abstract-v1',model:m,node:{path:[],player:m.actor,status:'decision',reachProbability:1,pot:state.pot,remaining:[...m.data.remaining],roundBets:[...m.data.roundBets],actions,rangeCombos:combos,rows:combos.map(c=>({...c,trained:true,probability:1/combos.length,actions:ids.map(id=>({id,frequency:1/ids.length,ev:0}))}))},episodes:1,passes:1,informationSets:1,elapsedMs:1,samplesPerAction:2,minEffectiveSamples:2,maxStandardError:0,continuationFallbackRate:0,phase:'sample-budget',equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation'};
    }
    const objective={kind:'icm' as const,version:1 as const,currency:'USD',field:h.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[10000],bounty:{kind:'none' as const},icmSamples:64};let cursor=-1;
    await expect(solveSessionHand(h,settings,()=>{},cached,objective,{save:async checkpoint=>{cursor=checkpoint.cursor;throw new Error('Stop after first new update');}})).rejects.toThrow('Stop after first new update');expect(cursor).toBe(last.cursor);
  });
  it('continues sampled CFR with exactly the same random stream, regrets and policy sums',()=>{
    const train=(t:OutcomeCfr,n:number)=>{for(let i=0;i<n;i++)for(let p=0;p<2;p++)t.episode(kuhn.sample(t.rng),p);};const a=new OutcomeCfr(91),b=new OutcomeCfr(1);train(a,30);b.restore(a.checkpoint());train(a,50);train(b,50);expect(b.checkpoint()).toEqual(a.checkpoint());
    const before=a.checkpoint(),bad=structuredClone(before);bad.nodes.at(-1)![1].sums[0]=NaN;expect(()=>a.restore(bad)).toThrow('Invalid');expect(a.checkpoint()).toEqual(before);
  });
  it('restores sampled decision coverage, representatives and held-out evaluation exactly',()=>{
    const priors=initialPriors(hand.players.length),a=new MultiStreetDecisionSolver(model,priors,settings),b=new MultiStreetDecisionSolver(model,priors,settings);for(let i=0;i<12;i++)a.step();const saved=a.checkpoint();b.restore(saved);expect(b.passes).toBe(a.passes);expect(b.elapsedMs).toBeGreaterThanOrEqual(saved.elapsedMs);
    for(let i=0;i<10;i++){a.step();b.step();}expect(b.trainer.checkpoint()).toEqual(a.trainer.checkpoint());const expected=a.result('sample-budget'),actual=b.result('sample-budget');expect(actual.node).toEqual(expected.node);expect(actual.episodes).toBe(expected.episodes);
    expect(()=>new MultiStreetDecisionSolver(model,priors,{...settings,seed:99}).restore(saved)).toThrow('Incompatible');const changed=structuredClone(priors);changed[0][0].weight*=2;expect(()=>new MultiStreetDecisionSolver(model,changed,settings).restore(saved)).toThrow('Incompatible');
  });
  it('binds payout/bounty valuation to checkpoint identity as well as the public decision',()=>{
    const h=hands[4],m=compileDecisions(h).decisions[0],priors=initialPriors(h.players.length),objective={kind:'icm' as const,version:1 as const,currency:'USD',field:h.players.map(p=>({player:p.name,stack:p.startingStack,bounty:1000})),payouts:[10000,5000],bounty:{kind:'pko' as const,cashBasisPoints:5000,winnerCollectsOwn:true},icmSamples:64};
    const a=new MultiStreetDecisionSolver(m,priors,settings,tournamentValuation(h,objective,settings.seed));for(let i=0;i<5;i++)a.step();const saved=a.checkpoint(),b=new MultiStreetDecisionSolver(m,priors,settings,tournamentValuation(h,objective,settings.seed));b.restore(saved);a.step();b.step();expect(b.trainer.checkpoint()).toEqual(a.trainer.checkpoint());
    expect(()=>new MultiStreetDecisionSolver(m,priors,settings,tournamentValuation(h,{...objective,payouts:[20000,5000]},settings.seed)).restore(saved)).toThrow('Incompatible');
  });
  it('restores exact river buffers and keeps regret updates, EVs and best responses unchanged',()=>{
    const {specification}=parseSolveForm(SMALL_FORM),a=new RangeRiverSolver(specification),b=new RangeRiverSolver(specification);for(let i=0;i<13;i++)a.step();b.restore(a.checkpoint());for(let i=0;i<21;i++){a.step();b.step();}expect(b.checkpoint()).toEqual(a.checkpoint());expect(b.quality()).toEqual(a.quality());expect(b.strategy([])).toEqual(a.strategy([]));
    const before=b.checkpoint(),bad=structuredClone(before);bad.nodes.at(-1)!.sums=new Float64Array(1);expect(()=>b.restore(bad)).toThrow('Invalid');expect(b.checkpoint()).toEqual(before);expect(()=>new RangeRiverSolver({...specification,pot:specification.pot+1}).restore(before)).toThrow('Incompatible');
  });
  it('preserves active elapsed time and invalidates stale river quality caches',()=>{
    const {specification}=parseSolveForm(SMALL_FORM),budget={iterations:100,targetExploitability:0,maxTimeMs:30000},a=new BrowserRiverSession(specification,budget),b=new BrowserRiverSession(specification,budget);for(let i=0;i<20;i++)a.step();b.quality();const saved=a.checkpoint();saved.elapsedMs=1234;b.restore(saved);expect(b.elapsedMs).toBeGreaterThanOrEqual(1234);expect(b.quality()).toEqual(a.quality());expect(()=>new BrowserRiverSession(specification,{...budget,maxTimeMs:20000}).restore(saved)).toThrow('Incompatible');
  });
  it('resumes within a hand after a saved training step without changing final policies',async()=>{
    let saved:DecisionTrainingCheckpoint|undefined;await expect(solveSessionHand(hand,settings,()=>{}, {},{kind:'chip-ev'},{save:async value=>{saved=value;throw new Error('Simulated interruption');}})).rejects.toThrow('Simulated interruption');expect(saved?.phase).toBe('training');let restored=0;
    const resumed=await solveSessionHand(hand,settings,()=>{}, {},{kind:'chip-ev'},{checkpoint:saved,restored:()=>restored++}),baseline=await solveSessionHand(hand,settings,()=>{});expect(restored).toBe(1);expect(resumed.issues).toEqual([]);expect(Object.keys(resumed.results)).toEqual(Object.keys(baseline.results));for(const cursor of Object.keys(baseline.results))expect(resumed.results[cursor].node).toEqual(baseline.results[cursor].node);
  // Two full hand solves take ~26.5s even in isolation on the supported runtime.
  // Allow suite contention without changing training budgets or policy assertions.
  },60000);
});
describe('durable checkpoint files and attempt isolation',()=>{
  it('stores typed river buffers atomically, checks identity/checksum and removes only owned files',()=>{
    const path=folder(),store=new TrainingStore(path),id='a'.repeat(64),session=new BrowserRiverSession(parseSolveForm(SMALL_FORM).specification,{iterations:100,targetExploitability:0,maxTimeMs:30000});session.step();const payload:DecisionTrainingCheckpoint={schema:'riverlab.decision-training.v1',cursor:3,phase:'training',engine:'range-vector-ts-cfr-v1',state:session.checkpoint()};store.save(id,payload);expect(store.load(id)?.checkpoint).toEqual(payload);expect(existsSync(join(path,id+'.training.tmp'))).toBe(false);
    copyFileSync(join(path,id+'.training'),join(path,'b'.repeat(64)+'.training'));expect(()=>store.load('b'.repeat(64))).toThrow('different request');const bytes=readFileSync(join(path,id+'.training'));bytes[bytes.length-1]^=1;writeFileSync(join(path,id+'.training'),bytes);expect(()=>store.load(id)).toThrow('checksum');expect(()=>store.load('../escape')).toThrow('identity');store.remove(id);expect(store.load(id)).toBeUndefined();
  });
  it('recovers a saved trainer after process restart while retaining legacy job identities',()=>{
    const first=manager(),job=first.manager.submit(hand,settings),saved=checkpoint();first.calls[0].reply({type:'training-checkpoint',sequence:1,checkpoint:saved});expect(job.trainingCheckpoint?.passes).toBeGreaterThan(0);
    const second=manager(first.directory);second.manager.start();expect(second.calls[0].checkpoint).toEqual(saved);expect(second.manager.get(job.id)?.attempt).toBe(2);second.calls[0].reply({type:'checkpoint-restored',cursor:model.cursor,engine:saved.engine});expect(second.manager.get(job.id)?.events?.some(e=>e.type==='training-resumed')).toBe(true);second.manager.close();
  });
  it('rejects late writes after cancellation or purge and preserves the last acknowledged checkpoint',()=>{
    const {manager:m,calls,directory}=manager(),job=m.submit(hand,settings),saved=checkpoint();calls[0].reply({type:'training-checkpoint',sequence:1,checkpoint:saved});m.cancel(job.id);const late=structuredClone(saved);late.cursor++;calls[0].reply({type:'training-checkpoint',sequence:2,checkpoint:late});expect(m.training.load(job.id)?.checkpoint.cursor).toBe(saved.cursor);m.resume(job.id);calls[0].exit();expect(calls[1].checkpoint).toEqual(saved);m.purge(job.handIdentity);calls[1].reply({type:'training-checkpoint',sequence:3,checkpoint:saved});expect(existsSync(join(directory,job.id+'.training'))).toBe(false);
  });
  it('keeps a corrupt training file from discarding healthy completed decisions',()=>{
    const first=manager(),job=first.manager.submit(hand,settings);first.manager.cancel(job.id);writeFileSync(join(first.directory,job.id+'.training'),'broken');const second=manager(first.directory);expect(second.manager.get(job.id)).toBeDefined();expect(second.manager.recoveryWarnings.some(w=>w.includes('training'))).toBe(true);expect(second.manager.get(job.id)?.checkpointWarning).toBeTruthy();second.manager.resume(job.id);expect(second.calls[0].checkpoint).toBeUndefined();second.manager.close();
  });
  it('retires trainer files only after persisting completed decision results',()=>{
    const {manager:m,calls,directory}=manager(),job=m.submit(hand,settings),saved=checkpoint();calls[0].reply({type:'training-checkpoint',sequence:1,checkpoint:saved});const result={model} as SessionJob['results'][string];calls[0].reply({type:'progress',cursor:model.cursor,progress:'completed',results:{[model.cursor]:result}});expect(existsSync(join(directory,job.id+'.training'))).toBe(false);expect(JSON.parse(readFileSync(join(directory,job.id+'.json'),'utf8')).job.results[model.cursor].model).toEqual(model);expect(job.trainingCheckpoint).toBeUndefined();
  });
});

import { afterEach,describe,expect,it } from 'vitest';
import { mkdtempSync,rmSync,writeFileSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,sep } from 'node:path';
import { createHash } from 'node:crypto';
import { JobManager } from '../src/server/job-manager';
import type { JobExecutor } from '../src/server/job-manager';
import type { SessionJob,SessionJobInput,SessionWorkerMessage } from '../src/analysis/session-contract';
import type { SampledDecision } from '../src/solver/session-solver';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { handIdentity } from '../src/analysis/hand-analysis';
import { compileDecisions } from '../src/analysis/session-model';
const hands=parseText(DEMO_TEXT,'demo.txt','',true).hands;
const folders:string[]=[];
function setup(path?:string){
  const directory=path??mkdtempSync(join(tmpdir(),'riverlab-jobs-'));if(!path)folders.push(directory);
  const calls:{input:SessionJobInput;cached:SessionJob['results'];reply:(m:SessionWorkerMessage)=>void;exit:(error?:string)=>void;cancelled:boolean}[]=[];
  const execute:JobExecutor=(input,cached,reply,exit)=>{const call={input,cached,reply,exit,cancelled:false};calls.push(call);return {cancel:()=>{call.cancelled=true;}};};
  return {manager:new JobManager(directory,execute),calls,directory};
}
function artifact(hand=hands[2]):SampledDecision{
  const model=compileDecisions(hand).decisions[0];return {schema:'riverlab.session-decision.v1',engine:'outcome-cfr-abstract-v1',model,node:{path:[],player:model.actor,status:'decision',reachProbability:1,pot:0,remaining:[],roundBets:[],rows:[],actions:[]},episodes:1,passes:1,informationSets:1,elapsedMs:1,samplesPerAction:2,minEffectiveSamples:2,maxStandardError:0,continuationFallbackRate:1,phase:'sample-budget',equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation'};
}
afterEach(()=>{for(const folder of folders.splice(0)){if(!resolve(folder).startsWith(resolve(tmpdir())+sep))throw new Error('Unexpected test directory');rmSync(folder,{recursive:true,force:true});}});
describe('durable local job architecture',()=>{
  it('preserves legacy BB identities and deduplicates immutable objective-specific requests',()=>{
    const {manager,calls}=setup(),hand=hands[2],settings={...DEFAULT_SESSION_SETTINGS},job=manager.submit(hand,settings);
    const legacy=createHash('sha256').update(JSON.stringify(['outcome-cfr-abstract-v1',handIdentity(hand),settings])).digest('hex');expect(job.id).toBe(legacy);
    expect(manager.submit(hand,settings).id).toBe(job.id);expect(calls).toHaveLength(1);
    const other=manager.submit(hand,settings,{kind:'icm',version:1,currency:'USD',field:hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[10000],bounty:{kind:'none'},icmSamples:64});
    expect(other.id).not.toBe(job.id);expect(other.state).toBe('queued');expect(()=>manager.submit(hand,{...settings,passes:-1})).toThrow('setting');
  });
  it('isolates late callbacks from cancelled attempts even after the same job resumes',()=>{
    const {manager,calls}=setup(),job=manager.submit(hands[2],DEFAULT_SESSION_SETTINGS);manager.cancel(job.id);expect(calls[0].cancelled).toBe(true);
    manager.resume(job.id);calls[0].exit();expect(calls).toHaveLength(2);expect(job.attempt).toBe(2);
    calls[0].reply({type:'error',error:'stale worker'});expect(job.state).toBe('running');expect(job.error).toBeUndefined();
    calls[1].reply({type:'error',error:'current worker'});calls[1].exit();expect(job.state).toBe('error');expect(job.error).toBe('current worker');
  });
  it('restores completed decision checkpoints after a crash and records lifecycle history',()=>{
    const first=setup(),job=first.manager.submit(hands[2],DEFAULT_SESSION_SETTINGS),result=artifact();
    first.calls[0].reply({type:'progress',results:{[result.model.cursor]:result},cursor:result.model.cursor,progress:'Saved one decision'});
    const second=setup(first.directory);second.manager.start();expect(second.calls).toHaveLength(1);expect(Object.keys(second.calls[0].cached)).toHaveLength(1);
    expect(second.manager.get(job.id)?.attempt).toBe(2);expect(second.manager.get(job.id)?.events?.some(e=>e.type==='recovered')).toBe(true);
    second.manager.close();expect(second.manager.get(job.id)?.state).toBe('queued');
    expect(JSON.parse(readFileSync(join(first.directory,job.id+'.json'),'utf8')).job.state).toBe('queued');
  });
  it('prioritizes a queued hand and purges all its profiles without accepting late results',()=>{
    const {manager,calls}=setup(),a=manager.submit(hands[2],DEFAULT_SESSION_SETTINGS),b=manager.submit(hands[3],DEFAULT_SESSION_SETTINGS),c=manager.submit(hands[4],DEFAULT_SESSION_SETTINGS);
    manager.prioritize(c.id);manager.cancel(a.id);calls[0].exit();expect(calls[1].input.hand.id).toBe(hands[4].id);expect(b.state).toBe('queued');
    manager.submit(hands[4],{...DEFAULT_SESSION_SETTINGS,seed:99});expect(manager.purge(handIdentity(hands[4]))).toBe(2);
    calls[1].reply({type:'progress',results:{},cursor:1,progress:'late'});calls[1].exit();expect(manager.get(c.id)).toBeUndefined();expect(manager.activeId).toBe(b.id);
    expect(manager.list().every(j=>!('results' in j)&&!('handIdentity' in j))).toBe(true);
  });
  it('keeps corrupt cache files visible as recovery warnings without discarding healthy work',()=>{
    const first=setup(),job=first.manager.submit(hands[2],DEFAULT_SESSION_SETTINGS);writeFileSync(join(first.directory,'f'.repeat(64)+'.json'),'broken');
    const second=setup(first.directory);expect(second.manager.get(job.id)).toBeDefined();expect(second.manager.recoveryWarnings).toHaveLength(1);
  });
});

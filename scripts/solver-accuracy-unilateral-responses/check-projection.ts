import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {MAX_STEPS} from '../solver-accuracy-variance-baselines/evaluate';
import {ResponseProfile} from './profile';
import {evaluateResponse} from './evaluate';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const root='output/solver-accuracy-public-context',read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),cases=read(root+'/development-v1/cases.json'),checks=[];
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot];if(c.method!=='context'||c.budgetKind!=='offline-sixty-seconds'||!['broad-preflop-9way-100bb-icm','fresh-four-flop-40bb-chip-ev'].includes(c.id))continue;
 const a=restoreReader(c,resolve(root+`/development-results-v1/artifacts/slot-${String(slot).padStart(3,'0')}`)),compiled=a.compiled,checkpoint=Reflect.get(a.reader,'trainer').checkpoint(),before=a.fingerprint(),n=64,stride=2*compiled.priors.length+5-compiled.model.board.length,cards=readFileSync(join(root,'development-v1',c.cardsFile)).subarray(0,n*stride),tapes=readFileSync(join(root,'development-v1',c.tapeFile)).subarray(0,n*MAX_STEPS*8);
 for(let target=0;target<compiled.priors.length;target++){
  const p=new ResponseProfile(compiled,a.reader,target,189401,performance.now()+120000,1),relative=(target-compiled.model.config.button+compiled.priors.length)%compiled.priors.length,subset={...checkpoint,nodes:checkpoint.nodes.filter(([key]:[string,unknown])=>JSON.parse(key)[2]===relative)};p.trainer.restore(subset);p.freeze();const weights=JSON.stringify(p.trainer.checkpoint()),ev=evaluateResponse(compiled,a.reader,p,target,cards,tapes,n);assert.equal(ev.gains.mean,0);assert.equal(ev.gains.m2,0);for(let i=0;i<n;i++)for(let player=0;player<compiled.priors.length;player++)assert.equal(ev.raw.readDoubleLE((i*2*compiled.priors.length+player)*8),ev.raw.readDoubleLE(((i*2+1)*compiled.priors.length+player)*8));assert.equal(JSON.stringify(p.trainer.checkpoint()),weights);checks.push({id:c.id,target,sourceRows:checkpoint.nodes.length,projectedRows:subset.nodes.length,rows:n,status:'passed',allPlayerIdentityPayoffsEqual:true,zeroTrainingUpdates:true});
 }
 assert.equal(a.fingerprint(),before);
}
assert.equal(checks.length,13);writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Zero-training projection of original target context rows into the response lookup, using already exposed qualifier data only. Identity payoff-byte checks validate same-representation action lifting and fallback on these paths. Conditional learned gains therefore need not be explained solely by a different response representation; this does not isolate self-play variance, convergence or abstraction errors causally.'},null,2));console.log(JSON.stringify({status:'passed',targets:checks.length,rowsPerTarget:64}));

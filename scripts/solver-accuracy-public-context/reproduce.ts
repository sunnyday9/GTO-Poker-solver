import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {evaluate,MAX_STEPS} from '../solver-accuracy-contested-betting/evaluate';
const root='output/solver-accuracy-contested-betting',out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const cases=JSON.parse(readFileSync(root+'/validation-v1/cases.json','utf8')),checks=[];
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot];if(c.fixture||c.method!=='v9')continue;
 const compiled=compileGeneralPosition(c.position),p=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:120000,maxUpdates:100000,maxInformationSets:250000},compiled.valuation),trainer=Reflect.get(p,'trainer');trainer.restore(JSON.parse(gunzipSync(readFileSync(root+`/validation-results-v1/artifacts/slot-${String(slot).padStart(3,'0')}/trainer-checkpoint.json.gz`)).toString()));
 const n=256,stride=2*c.position.stacks.length+5,ev=evaluate(compiled,p,readFileSync(join(root,'validation-v1',c.cardsFile)).subarray(0,n*stride),readFileSync(join(root,'validation-v1',c.tapeFile)).subarray(0,n*MAX_STEPS*8),n),post=Object.entries(ev.coverage).filter(([k])=>k!=='0').map(([,v])=>v),visits=post.reduce((s,v)=>s+v.visits,0),trained=post.reduce((s,v)=>s+v.exact+v.abstract,0);assert.ok(visits>0);checks.push({id:c.id,slot,rows:n,postflopVisits:visits,trainedPostflop:trained,zeroTrainingUpdates:true});
}
assert.equal(checks.length,2);writeFileSync(join(out,'report.json'),JSON.stringify({status:checks.every(c=>c.trainedPostflop===0)?'reproduced':'changed',checks,boundary:'Lookup symptom only, not an accuracy gate. Reuses exposed saved profiles and held-out prefixes without training.'},null,2));console.log(JSON.stringify({checks}));if(checks.every(c=>c.trainedPostflop===0))process.exitCode=1;

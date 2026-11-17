import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {ContextProfile,ContextPriorProfile} from './profile';
const root='output/solver-accuracy-public-context',out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),cases=read(root+'/development-v1/cases.json'),report=read(root+'/development-results-v1/artifacts/report.json'),checks=[];
for(const slot of [17,13]){
 const c=cases[slot],r=report.results[slot];assert.equal(c.budgetKind,'cold-five-seconds');assert.ok(['context','context-prior'].includes(c.method));const compiled=compileGeneralPosition(c.position),old=(name:string)=>JSON.parse(gunzipSync(readFileSync(root+`/development-results-v1/artifacts/slot-${String(slot).padStart(3,'0')}/${name}-checkpoint.json.gz`)).toString()),bp=new ContextProfile(compiled,c.seed,performance.now()+120000,r.componentUpdates.context);while(bp.step()){}assert.equal(bp.trainer.episodes,r.componentUpdates.context);assert.deepEqual(bp.trainer.checkpoint(),old('context'));
 if(c.method==='context-prior'){const before=bp.trainer.checkpoint(),p=new ContextPriorProfile(compiled,bp,c.seed^0x3c6ef372,performance.now()+120000,r.componentUpdates.exact);while(p.step()){}assert.deepEqual(Reflect.get(p.exact,'trainer').checkpoint(),old('exact'));assert.deepEqual(bp.trainer.checkpoint(),before);}
 checks.push({slot,id:c.id,method:c.method,componentUpdates:r.componentUpdates,allTrainerNumericStateBitwiseEqual:true});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceSha256:createHash('sha256').update(readFileSync('scripts/solver-accuracy-public-context/check-fixed.ts')).digest('hex'),boundary:'Fixed completed-count source/training reproduction of two exposed timed profiles, not strategy accuracy or monotone convergence.'},null,2));console.log(JSON.stringify({status:'passed',profiles:checks.length}));

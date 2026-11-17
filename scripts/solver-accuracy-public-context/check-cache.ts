import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {restoreReader} from './restore';
import {CachedReader} from './cached-reader';
import {evaluate,MAX_STEPS} from './evaluate';
const root=resolve('output/solver-accuracy-public-context'),protocol=join(root,'development-v1'),out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const cases=JSON.parse(readFileSync(join(protocol,'cases.json'),'utf8')),selected=new Map<string,{slot:number;c:any}>();for(let slot=0;slot<cases.length;slot++){const c=cases[slot];if(c.budgetKind==='offline-sixty-seconds')selected.set(c.id+':'+c.method,{slot,c});}assert.equal(selected.size,9);const checks=[];
for(const {slot,c}of selected.values()){
 const p=restoreReader(c,join(root,'development-results-v1/artifacts',`slot-${String(slot).padStart(3,'0')}`)),before=p.fingerprint(),n=128,stride=2*c.position.stacks.length+5-c.position.board.length,cards=readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),tapes=readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),original=evaluate(p.compiled,p.reader,cards,tapes,n),cached=new CachedReader(p.reader),replay=evaluate(p.compiled,cached,cards,tapes,n);assert.ok(original.raw.equals(replay.raw));assert.deepEqual(original.coverage,replay.coverage);assert.deepEqual(original.continuationCoverage,replay.continuationCoverage);assert.equal(p.fingerprint(),before);assert.ok(cached.hits>0);checks.push({slot,id:c.id,method:c.method,rows:n,bytes:original.raw.length,cacheHits:cached.hits,cacheMisses:cached.misses,payoffAndCoverageBitwiseEqual:true,weightsUnchanged:true});writeFileSync(join(out,'partial-report.json'),JSON.stringify({checks},null,2));
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Own/visible/public fixed-profile evaluation cache only; no policy or training change. No strategy-quality claim.'},null,2));console.log(JSON.stringify({status:'passed',profiles:checks.length}));

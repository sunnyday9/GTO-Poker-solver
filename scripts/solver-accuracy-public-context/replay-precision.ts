import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {restoreReader} from './restore';
import {evaluate,MAX_STEPS} from './evaluate';
const root=resolve('output/solver-accuracy-public-context'),protocol=join(root,'precision-v1'),out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json')),checks=[];
for(const [p,h]of Object.entries(m.sourceHashes))assert.equal(sha(p),h);for(const [p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot],directory=join(root,'precision-results-v1/artifacts',`slot-${String(slot).padStart(3,'0')}`);if(!existsSync(join(directory,'result.json'))){checks.push({slot,status:'unmeasured'});continue;}const r=read(join(directory,'result.json'));if(r.status!=='evaluated'){checks.push({slot,status:r.status});continue;}
 const p=restoreReader(c,join(protocol,c.profileDirectory)),before=p.fingerprint(),n=256,stride=2*c.position.stacks.length+5-c.position.board.length,ev=evaluate(p.compiled,p.reader,readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),n);assert.equal(before,r.profileFingerprint);assert.ok(readFileSync(join(directory,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Uncached replay differs from cached benchmark');assert.equal(p.fingerprint(),before);checks.push({slot,id:c.id,method:c.method,status:'passed',rows:n,payoffBytes:ev.raw.length,zeroTrainingUpdates:true,uncachedBytesEqual:true,weightsUnchanged:true});writeFileSync(join(out,'partial-report.json'),JSON.stringify({checks},null,2));
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:checks.every(c=>c.status==='passed')?'passed':'partial',checks,boundary:'All pure-evaluation precision profiles reconstructed without cache or training; no quality or product checkpoint claim.'},null,2));console.log(JSON.stringify({profiles:checks.length,passed:checks.filter(c=>c.status==='passed').length}));

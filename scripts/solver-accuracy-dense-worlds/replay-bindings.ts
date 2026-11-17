// Recheck the frozen table identities without training or evaluating responses.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {FrozenFinitePolicy} from '../solver-accuracy-direct-response/frozen-policy';
import {finiteTrace} from '../solver-accuracy-policy-population/finite-poker-adapter';
const [protocol,original,replay]=process.argv.slice(2),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const r=read(join(original,'report.json')),rr=read(join(replay,'artifacts/report.json')),p=r.points.at(-1);
assert.equal(rr.job,r.job);assert.equal(r.protocolSha256,sha(join(protocol,'manifest.json')));
if(rr.status==='not-measured'){assert.equal(r.points.length,0);}
else {
 assert.equal(rr.status,'passed');assert.ok(p);assert.equal(rr.point,p.point);assert.equal(rr.pointCounter,p.counter);assert.equal(rr.terminalStateCaptured,r.finalStateCaptured);assert.equal(rr.terminalCounter,r.terminalCounter);
 assert.deepEqual(rr.checks.map((x:any)=>x.output),['average','current']);assert.deepEqual(p.outputs.map((x:any)=>x.output),['average','current']);
 const fixture=read(join(protocol,'cases.json'))[r.case].fixture,trace=finiteTrace(fixture);
 for(let i=0;i<2;i++){
  const output=p.outputs[i],data=read(join(original,output.file)),digests=data.rows.map((rows:any,player:number)=>new FrozenFinitePolicy(trace,player,rows).fingerprint());
  assert.deepEqual(digests,data.digests);assert.deepEqual(digests,output.digests);assert.deepEqual(digests,rr.checks[i].digests);assert.equal(rr.checks[i].status,'passed');assert.equal(rr.checks[i].gains.length,output.evaluation.gains.length);
  rr.checks[i].gains.forEach((v:number,j:number)=>assert.ok(Number.isFinite(v)&&Math.abs(v-output.evaluation.gains[j])<1e-8));
 }
 if(r.finalStateCaptured){assert.equal(p.counter,r.terminalCounter);assert.equal(p.sourceFingerprintAfter,r.terminalFingerprint);}
}
console.log(JSON.stringify({protocolSha256:sha(join(protocol,'manifest.json')),originalReportSha256:sha(join(original,'report.json')),replayReportSha256:sha(join(replay,'artifacts/report.json')),tableHashes:p?p.outputs.map((v:any)=>({output:v.output,file:v.file,sha256:sha(join(original,v.file))})):[],status:rr.status,job:r.job}));

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {evaluateRiver} from '../solver-accuracy-root-index/reference-repair';
import {FrozenFinitePolicy} from '../solver-accuracy-direct-response/frozen-policy';
import {finiteTrace,referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
const protocol=resolve(process.argv[2]),jobDir=resolve(process.argv[3]),out=resolve(process.argv[4]),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const m=read(join(protocol,'manifest.json')),report=read(join(jobDir,'report.json'));assert.equal(report.protocolSha256,sha(join(protocol,'manifest.json')));
for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
if(!report.points.length){writeFileSync(join(out,'report.json'),JSON.stringify({status:'not-measured',job:report.job,originalStatus:report.status,reason:'No complete observation point',broadGrade:null},null,2));process.exit(0);}
const f=read(join(protocol,'cases.json'))[report.case].fixture,trace=finiteTrace(f),point=report.points.at(-1),checks:any[]=[];
for(const output of point.outputs){
 const data=read(join(jobDir,output.file)),policies=data.rows.map((rs:any,p:number)=>new FrozenFinitePolicy(trace,p,rs)),before=policies.map((p:FrozenFinitePolicy)=>p.fingerprint());assert.deepEqual(before,data.digests);assert.deepEqual(before,output.digests);
 const evaluation=evaluateRiver(f,(s,h,a)=>policies[s.actor].policyAtPublic(referenceObservation(f,s,h,a)).frequencies,m.denseLimits.maximumNodes);
 for(const[key,values]of [['values',evaluation.value],['bestResponse',evaluation.bestResponse],['gains',evaluation.gains]]as const){assert.equal(values.length,output.evaluation[key].length);values.forEach((v,p)=>assert.ok(Math.abs(v-output.evaluation[key][p])<1e-8,`${key}:${p}`));}
 assert.equal(evaluation.rootPot,output.evaluation.rootPot);assert.deepEqual(policies.map((p:FrozenFinitePolicy)=>p.fingerprint()),before);checks.push({output:output.output,status:'passed',nodes:evaluation.nodes,worlds:evaluation.worlds,gains:evaluation.gains,digests:before});
}
assert.deepEqual(checks.map(c=>c.output),['average','current']);
if(report.finalStateCaptured){assert.equal(point.counter,report.terminalCounter);assert.equal(point.sourceFingerprintAfter,report.terminalFingerprint);}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',job:report.job,originalStatus:report.status,point:point.point,pointCounter:point.counter,terminalCounter:report.terminalCounter,terminalStateCaptured:report.finalStateCaptured,checks,zeroTrainingUpdates:true,broadGrade:null,boundary:'Independent preserved finite evaluator on both final complete observation profiles. A stale exported point after later stop remains explicitly separate from terminal state. Shared reference rules, floating finite menu; no broad/latency/resume claim.'},null,2));console.log(JSON.stringify({status:'passed',job:report.job,checks:checks.length,point:point.point}));

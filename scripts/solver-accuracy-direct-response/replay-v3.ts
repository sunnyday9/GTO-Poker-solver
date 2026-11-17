import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {evaluateRiver} from '../solver-accuracy-root-index/reference-repair';
import {finiteTrace,referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
import {IndependentPolicyReaderV2} from '../solver-accuracy-policy-population/mixture-reader-v2';
import {FrozenFinitePolicy} from './frozen-policy';
const protocol=resolve(process.argv[2]),jobDir=resolve(process.argv[3]),out=resolve(process.argv[4]),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const report=read(join(jobDir,'report.json')),manifest=read(join(protocol,'manifest.json'));assert.equal(sha(join(protocol,'manifest.json')),report.protocolSha256);
for(const[p,h]of Object.entries(manifest.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}
for(const[p,h]of Object.entries(manifest.inputs))assert.equal(sha(join(protocol,p)),h);
if(!report.selectedProfile){writeFileSync(join(out,'report.json'),JSON.stringify({status:'not-measured',job:report.job,originalStatus:report.status,broadGrade:null},null,2));process.exit(0);}
const f=read(join(protocol,'cases.json'))[report.case].fixture,selected=read(join(jobDir,'selected-profile.json')),trace=finiteTrace(f),policies=selected.components.map((cs:any[],p:number)=>cs.map(c=>{const record=read(join(jobDir,c.file)),policy=new FrozenFinitePolicy(trace,p,record.rows);assert.equal(policy.digest,c.digest);assert.equal(policy.digest,record.digest);return policy;})),before=policies.map((ps:FrozenFinitePolicy[])=>ps.map(p=>p.fingerprint()));
const last=report.rounds.at(-1),expectedDigests=last?last.fingerprintsBefore:report.fingerprints,expectedWeights=last?last.search.mixtures:policies.map(()=>[1]);
assert.deepEqual(before,expectedDigests);assert.deepEqual(selected.weights,expectedWeights);
const reader=new IndependentPolicyReaderV2(trace,policies.map((ps:FrozenFinitePolicy[],p:number)=>({weights:selected.weights[p],components:ps.map(policy=>({id:policy.digest,player:p,rootScope:trace.scopeKey,reader:policy}))})));
const evaluation=evaluateRiver(f,(s,h,a)=>reader.policyAtPublic(referenceObservation(f,s,h,a)).frequencies,manifest.oracleLimits.maximumNodes);
const original=report.rounds.at(-1)??read(join(jobDir,'initial-evaluation.json'));
assert.equal(evaluation.rootPot,read(join(jobDir,'initial-evaluation.json')).rootPot);
for(const[key,values]of [['values',evaluation.value],['bestResponse',evaluation.bestResponse],['gains',evaluation.gains]] as const){const expected=original[key];assert.equal(values.length,expected.length);values.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-8,`${key}:${i}`));}
assert.deepEqual(policies.map((ps:FrozenFinitePolicy[])=>ps.map(p=>p.fingerprint())),before);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',job:report.job,originalStatus:report.status,completeFiniteOracleReplay:true,selectedMetadataMatchesRound:true,rootPot:evaluation.rootPot,nodes:evaluation.nodes,worlds:evaluation.worlds,gains:evaluation.gains,fingerprintsBefore:before,fingerprintsAfter:before,zeroTrainingUpdates:true,broadGrade:null,boundary:'Independent frozen-table replay through the preserved finite evaluator. Shares independent reference betting/settlement with extraction; floating finite-menu comparison, not another rules implementation or broad certificate.'},null,2));console.log(JSON.stringify({status:'passed',job:report.job,worlds:evaluation.worlds,nodes:evaluation.nodes}));

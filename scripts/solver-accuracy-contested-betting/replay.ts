import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {evaluate,MAX_STEPS} from './evaluate';
import {ProjectedV8} from './projection';
const root=resolve('output/solver-accuracy-contested-betting'),protocol=join(root,'validation-v1'),results=join(root,'validation-results-v1/artifacts'),out=resolve(process.argv[2]);
assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json'));
for(const [p,h]of Object.entries(manifest.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}
for(const [p,h]of Object.entries(manifest.legacySourceHashes))assert.equal(sha(join(protocol,'legacy',p)),h);
for(const [p,h]of Object.entries(manifest.inputs))assert.equal(sha(join(protocol,p)),h);
const old=await import(pathToFileURL(join(protocol,'legacy/src/solver/general-solver.ts')).href),oldCompiler=await import(pathToFileURL(join(protocol,'legacy/src/solver/general-position.ts')).href),checks=[];
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot];if(c.fixture)continue;
 const original=join(results,`slot-${String(slot).padStart(3,'0')}`),r=read(join(original,'result.json'));assert.equal(r.status,'broad-evaluated');
 const canonical=compileGeneralPosition(c.position),compiled=c.method==='v9'?canonical:oldCompiler.compileGeneralPosition(c.position),Solver=c.method==='v9'?GeneralSolver:old.GeneralSolver,profile=new Solver(compiled.model,compiled.priors,{seed:c.seed,maxMs:120000,maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation),trainer=Reflect.get(profile,'trainer');
 trainer.restore(JSON.parse(gunzipSync(readFileSync(join(original,'trainer-checkpoint.json.gz'))).toString()));
 // Lookup-only reconstruction: no step() or new training of any component.
 const fingerprint=()=>createHash('sha256').update(JSON.stringify(trainer.checkpoint())).digest('hex'),before=fingerprint();assert.equal(before,r.profileFingerprint);
 const n=256,stride=canonical.priors.length*2+5-canonical.model.board.length,reader=c.method==='v9'?profile:new ProjectedV8(profile,canonical.model),ev=evaluate(canonical,reader,readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),n);
 assert.ok(readFileSync(join(original,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Payoff byte mismatch');assert.equal(fingerprint(),before);
 checks.push({slot,id:c.id,method:c.method,rows:n,payoffBytes:ev.raw.length,profileFingerprint:before,zeroTrainingUpdates:true,payoffBytesMatch:true});
}
assert.equal(checks.length,4);writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',protocolSha256:sha(join(protocol,'manifest.json')),checks,boundary:'Lookup-only authored diagnostic checkpoint replays; not a portable product-checkpoint or strategy-quality certificate.'},null,2));console.log(JSON.stringify({status:'passed',profiles:checks.length,rowsPerProfile:256}));

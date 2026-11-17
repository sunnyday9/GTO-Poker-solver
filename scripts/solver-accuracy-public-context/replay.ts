import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {ContextProfile,ContextPriorProfile} from './profile';
import {evaluate,MAX_STEPS} from './evaluate';
const base=resolve('output/solver-accuracy-public-context'),protocol=join(base,'development-v1'),results=join(base,'development-results-v1/artifacts'),out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json')),checks=[];
for(const [p,h]of Object.entries(m.sourceHashes))assert.equal(sha(p),h);for(const [p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot],original=join(results,`slot-${String(slot).padStart(3,'0')}`);if(!existsSync(join(original,'result.json'))){checks.push({slot,status:'unmeasured'});continue;}const r=read(join(original,'result.json'));if(r.status!=='evaluated'){checks.push({slot,status:r.status});continue;}
 const compiled=compileGeneralPosition(c.position),components:Record<string,any>={};let p:any;
 const restore=(name:string,t:any)=>{t.restore(JSON.parse(gunzipSync(readFileSync(join(original,name+'-checkpoint.json.gz'))).toString()));components[name]=t;};
 if(c.method==='v9'){p=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:120000,maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation);restore('exact',Reflect.get(p,'trainer'));}
 else{const bp=new ContextProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates);restore('context',bp.trainer);bp.freeze();if(c.method==='context')p=bp;else{p=new ContextPriorProfile(compiled,bp,c.seed^0x3c6ef372,performance.now()+120000,c.maxUpdates);restore('exact',Reflect.get(p.exact,'trainer'));}}
 const fingerprint=()=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.checkpoint()])))).digest('hex'),before=fingerprint();assert.equal(before,r.profileFingerprint);const n=256,stride=2*compiled.priors.length+5-compiled.model.board.length,ev=evaluate(compiled,p,readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),n);assert.ok(readFileSync(join(original,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Payoff replay mismatch');assert.equal(fingerprint(),before);checks.push({slot,id:c.id,method:c.method,budgetKind:c.budgetKind,status:'passed',rows:n,payoffBytes:ev.raw.length,profileFingerprint:before,zeroTrainingUpdates:true});writeFileSync(join(out,'partial-report.json'),JSON.stringify({checks},null,2));
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:checks.every(c=>c.status==='passed')?'passed':'partial',checks,boundary:'Lookup-only reconstruction of authored diagnostic checkpoints and frozen prior. No step calls, product checkpoint contract or strategy-quality claim.'},null,2));console.log(JSON.stringify({profiles:checks.length,passed:checks.filter(c=>c.status==='passed').length,rowsPerProfile:256}));

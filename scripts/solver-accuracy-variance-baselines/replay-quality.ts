import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {ContextProfile} from '../solver-accuracy-public-context/profile';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {FoldProfile} from './profiles';
import {evaluate,MAX_STEPS} from './evaluate';

const root=resolve('output/solver-accuracy-variance-baselines'),protocol=join(root,'quality-v1'),out=resolve(process.argv[2]);
assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json')),checks:any[]=[];
for(const [p,h] of Object.entries(m.sourceHashes))assert.equal(sha(p),h,'Live frozen source drift '+p);
for(const [p,h] of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
for(let slot=0;slot<cases.length;slot++){
 const c=cases[slot],folder=c.phase==='development'?'quality-development-results-v1':'quality-fresh-results-v1',directory=join(root,folder,'artifacts',`slot-${String(slot).padStart(3,'0')}`),phase=read(join(root,folder,'artifacts/report.json')),row=phase.results.find((r:any)=>r.slot===slot);
 assert.ok(row);if(row.status!=='evaluated'){checks.push({slot,status:'not-measured',originalStatus:row.status});continue;}
 assert.equal(row.manifestSha256,sha(join(protocol,'manifest.json')));
 let compiled:any,p:any,fingerprint:()=>string;const components:Record<string,any>={};
 if(c.trainingKind==='frozen-reference'){
  const loaded=restoreReader(c.referenceCase,join(protocol,c.profileDirectory));compiled=loaded.compiled;p=loaded.reader;fingerprint=loaded.fingerprint;
 }else{
  compiled=compileGeneralPosition(c.position);
  if(c.method==='reference-v9')p=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:120000,maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation);
  else if(c.method==='reference-context')p=new ContextProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates);
  else p=new FoldProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates,c.method.startsWith('exact')?'exact':'context',true,c.method.endsWith('cv'));
  components.trainer=Reflect.get(p,'trainer');if(p instanceof FoldProfile)components.baselines=p.bank;
  for(const [name,t] of Object.entries(components))t.restore(JSON.parse(gunzipSync(readFileSync(join(directory,name+'-checkpoint.json.gz'))).toString()));
  fingerprint=()=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.checkpoint()])))).digest('hex');
 }
 const before=fingerprint();assert.equal(before,row.profileFingerprint);
 const n=256,stride=2*c.position.stacks.length+5-compiled.model.board.length,tickets=c.ticketFile?read(join(protocol,c.ticketFile)):undefined;
 const ev=evaluate(compiled,p,readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),n,tickets);
 assert.ok(readFileSync(join(directory,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Uncached payoff replay mismatch at '+slot);
 assert.equal(fingerprint(),before,'Replay mutated profile');
 checks.push({slot,id:c.id,method:c.method,budgetKind:c.budgetKind,trainingKind:c.trainingKind,status:'passed',rows:n,payoffBytes:ev.raw.length,profileFingerprint:before,zeroTrainingUpdates:true,uncached:true,weightedJoint:!!tickets});
 writeFileSync(join(out,'partial-report.json'),JSON.stringify({checks},null,2));console.log(JSON.stringify({slot,status:'passed'}));
}
assert.equal(checks.length,40);const measured=checks.filter(c=>c.status==='passed').length;
writeFileSync(join(out,'report.json'),JSON.stringify({status:measured===40?'passed':'partial',planned:40,measured,checks,boundary:'All planned rows retained. Lookup-only checkpoint reconstruction and uncached payoff-byte replay of 256 frozen rows per measured profile. No training calls, public checkpoint contract, policy-quality or repeated-resolution certificate.'},null,2));
console.log(JSON.stringify({planned:40,measured,rowsPerProfile:256}));

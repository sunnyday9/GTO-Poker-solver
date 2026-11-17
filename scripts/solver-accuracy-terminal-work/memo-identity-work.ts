import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {solverFingerprint} from '../solver-accuracy-dense-worlds/observe';
import {createMemoPositionSolver} from './terminal-memo-v3';
const protocol=resolve(process.argv[2]),index=Number(process.argv[3]),out=resolve(process.argv[4]),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const m=read(join(protocol,'manifest.json')),job=read(join(protocol,'jobs.json'))[index],c=read(join(protocol,'cases.json'))[job.case];
for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
const records:any[]=[];
for(const mode of job.order){
 let solver:GeneralSolver|undefined,statistics:(()=>unknown)|undefined,stage='construction',status='initializing',error:string|undefined,calls=0,setupMs=0,trainingMs=0,lastCommitMs=0;
 const start=performance.now();
 try{
  const budget={seed:job.seed,maxMs:m.maxMs,maxUpdates:m.maxUpdates,maxInformationSets:m.maxInformationSets};
  if(mode==='baseline'){const p=compileGeneralPosition(structuredClone(c.position));solver=new GeneralSolver(p.model,p.priors,budget,p.valuation);}
  else{const built=createMemoPositionSolver(c.position,budget,m.modes[mode]);solver=built.solver;statistics=built.statistics;}
  setupMs=performance.now()-start;stage='training';status='running';const trainer=Reflect.get(solver,'trainer');assert.ok(!Reflect.get(solver,'vector'));
  const trainStart=performance.now();
  try{while(trainer.episodes<m.successfulEpisodes&&calls<m.maximumStepCalls){const before=trainer.episodes;calls++;if(!solver.step()){status='stopped';break;}if(trainer.episodes>before)lastCommitMs=performance.now()-start;}}
  finally{trainingMs=performance.now()-trainStart;}
  if(status==='running')status=trainer.episodes>=m.successfulEpisodes?'target-complete':'step-call-limit';
 }catch(e){error=String(e);status='error';}
 const elapsedBeforeCaptureMs=performance.now()-start;stage='capture';
 const fingerprint=solver?solverFingerprint(solver):undefined,diagnostics=solver?.diagnostics(),root=solver?.rootPolicies();if(solver)assert.equal(solverFingerprint(solver),fingerprint);
 const record={mode,status,error,calls,setupMs,trainingMs,elapsedBeforeCaptureMs,lastCommitMs,fingerprint,episodes:solver?Reflect.get(solver,'trainer').episodes:null,continuationSeen:solver?Reflect.get(solver,'continuationSeen'):null,continuationUnknown:solver?Reflect.get(solver,'continuationUnknown'):null,root,traversal:diagnostics?.traversal,phase:diagnostics?.phase,statistics:statistics?.()};
 records.push(record);writeFileSync(join(out,'mode-'+mode+'.json'),JSON.stringify(record,null,2));
}
const baseline=records.find(r=>r.mode==='baseline');let status='passed',error:string|undefined;
try{assert.equal(records.length,2);assert.equal(baseline.status,'target-complete');for(const r of records){assert.equal(r.status,'target-complete');assert.equal(r.fingerprint,baseline.fingerprint);assert.equal(r.episodes,m.successfulEpisodes);assert.equal(r.calls,baseline.calls);assert.equal(r.continuationSeen,baseline.continuationSeen);assert.equal(r.continuationUnknown,baseline.continuationUnknown);assert.equal(r.traversal,baseline.traversal);assert.deepEqual(r.root,baseline.root);}}catch(e){status='failed';error=String(e);}
writeFileSync(join(out,'report.json'),JSON.stringify({status,error,job:index,case:job.case,id:c.id,seed:job.seed,order:job.order,protocolSha256:sha(join(protocol,'manifest.json')),records,qualityCasesAdded:0,broadGrade:null,boundary:'Fixed successful work, two fresh same-process modes in bound seed-balanced AB/BA order. Factory/compile/setup and training recorded before capture. Not a five-second solve, quality measurement, independent timing replication or broad certificate.'},null,2));console.log(JSON.stringify({job:index,status,times:records.map(r=>({mode:r.mode,totalMs:r.elapsedBeforeCaptureMs,trainingMs:r.trainingMs}))}));if(status!=='passed')process.exitCode=1;

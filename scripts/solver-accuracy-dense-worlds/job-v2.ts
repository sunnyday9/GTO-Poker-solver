import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {DenseWorldCfrV3} from './dense-v3';
import {captureSolverPolicies,solverFingerprint} from './observe';
import {captureSolverCurrent} from './current';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {FrozenFinitePolicy} from '../solver-accuracy-direct-response/frozen-policy';
import {finiteTrace} from '../solver-accuracy-policy-population/finite-poker-adapter';

const protocol=resolve(process.argv[2]),index=Number(process.argv[3]),out=resolve(process.argv[4]),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const m=read(join(protocol,'manifest.json')),job=read(join(protocol,'jobs.json'))[index],c=read(join(protocol,'cases.json'))[job.case],f=c.fixture;
for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
const start=performance.now(),coldDeadline=start+job.trainingMs,denseAbsoluteDeadline=performance.now()+m.setupLimitMs,points:any[]=[];let reference:DenseWorldCfrV3|undefined,solver:GeneralSolver|undefined,trainingMs=0,setupMs=0,lastCommitMs=0,status='initializing',error:string|undefined,stage='construction',lastSavedCounter=-1,lastSavedFingerprint:string|undefined,observationMs=0,terminalCounter:number|undefined,terminalFingerprint:string|undefined,elapsedBeforeCertificationMs:number|undefined;
const write=(name:string,value:unknown)=>writeFileSync(join(out,name),JSON.stringify(value,null,2),{flag:'wx'});
const limit=m.denseLimits,span=f.objective==='chip-ev'?f.stacks.reduce((s:number,v:number)=>s+v,0):f.payouts[0],depth=f.stacks.reduce((s:number,v:number)=>s+v,0)+5*f.stacks.length,allowance=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);
try {
 reference=new DenseWorldCfrV3(f,{...limit,deadline:job.kind==='dense-cold'?coldDeadline:denseAbsoluteDeadline});
 if(job.kind==='sampler-trajectory'){const compiled=compileGeneralPosition(c.position);solver=new GeneralSolver(compiled.model,compiled.priors,{seed:job.seed,maxMs:600000,maxUpdates:m.maximumEpisodes,maxInformationSets:250000},compiled.valuation);assert.ok(!Reflect.get(solver,'vector'));}
 setupMs=performance.now()-start;
 const templates=reference.exportRows(),trace=finiteTrace(f),getCounter=()=>solver?(Reflect.get(solver,'trainer')as{episodes:number}).episodes:reference!.passes,fp=()=>solver?solverFingerprint(solver):reference!.fingerprint();
 const checkpoint=(labels:string[])=>{
  const observedAt=performance.now(),before=fp(),referenceBefore=reference!.fingerprint(),counter=getCounter(),point=points.length,outputs:any[]=[];
  for(const output of ['average','current']as const){
   const rows=solver?(output==='average'?captureSolverPolicies(solver,templates):captureSolverCurrent(solver,templates)):reference!.exportRows(output),evaluation=reference!.evaluate(output,performance.now()+m.evaluationLimitMs,solver?rows:undefined),policies=rows.map((rs,p)=>new FrozenFinitePolicy(trace,p,rs));
   const file=`point-${String(point).padStart(3,'0')}-${output}-policy.json`;write(file,{rows:policies.map(p=>p.exportRows()),digests:policies.map(p=>p.digest)});
   const scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((s:number,v:number)=>s+v,0);outputs.push({output,evaluation,file,digests:policies.map(p=>p.digest),gate:.01*scale,allowance,numericalGate:evaluation.gains.every(v=>v+allowance<=.01*scale)});
  }
  assert.equal(fp(),before);assert.equal(reference!.fingerprint(),referenceBefore);
  const record={point,labels,counter,clock:solver?'successful-sampled-episodes':'complete-dense-passes',worldTraversals:solver?counter:counter*reference!.dimensions.worlds,trainingMs,setupMs,lastCommitMs,elapsedSinceJobStartMs:observedAt-start,sourceFingerprintBefore:before,sourceFingerprintAfter:fp(),referenceFingerprintUnchanged:true,diagnostics:solver?.diagnostics(),outputs,observationMs:performance.now()-observedAt};
  write(`point-${String(point).padStart(3,'0')}.json`,record);points.push(record);lastSavedCounter=counter;lastSavedFingerprint=record.sourceFingerprintAfter;observationMs+=performance.now()-observedAt;
 };
 const fixed=solver?m.sampledMilestones:m.denseMilestones;let fi=0,ti=0;
 if(job.kind!=='dense-cold')checkpoint(['initial']);
 stage='training';status='training';
 while((job.kind==='dense-cold'?performance.now()<coldDeadline:trainingMs<job.trainingMs)&&getCounter()<(solver?m.maximumEpisodes:m.maximumPasses)){
  const stepStart=performance.now(),beforeCounter=getCounter();let stopped=false,failed=false,failure:unknown;
  try{if(solver){if(!solver.step())stopped=true;}else reference.iterate(job.kind==='dense-cold'?coldDeadline:stepStart+Math.max(0,job.trainingMs-trainingMs));}
  catch(e){failed=true;failure=e;}
  finally{trainingMs+=performance.now()-stepStart;if(getCounter()>beforeCounter)lastCommitMs=performance.now()-start;}
  if(failed){if(/deadline/i.test(String(failure))){error=String(failure);status=job.kind!=='dense-cold'&&performance.now()>=denseAbsoluteDeadline?'absolute-dense-deadline':'training-deadline';break;}throw failure;}
  if(stopped){const phase=solver!.diagnostics().phase;status=phase==='resource-limit'?'resource-limit':phase==='time-budget'?'inner-wall-deadline':phase==='update-budget'?'update-limit':'stopped-'+phase;break;}
  const labels:string[]=[];while(fi<fixed.length&&getCounter()>=fixed[fi])labels.push(`fixed-${fixed[fi++]}`);while(ti<m.timeMilestones.length&&trainingMs>=m.timeMilestones[ti])labels.push(`training-ms-${m.timeMilestones[ti++]}`);
  if(job.kind!=='dense-cold'&&labels.length)checkpoint(labels);
 }
 elapsedBeforeCertificationMs=performance.now()-start;terminalCounter=getCounter();terminalFingerprint=fp();
 stage='final-observation';if(getCounter()!==lastSavedCounter||terminalFingerprint!==lastSavedFingerprint)checkpoint(['final']);else if(points.length)write('final-existing-point.json',{point:points.length-1,counter:terminalCounter,fingerprint:terminalFingerprint});
 if(status==='training')status=getCounter()>=(solver?m.maximumEpisodes:m.maximumPasses)?'update-limit':'training-budget';
}catch(e){error=String(e);status=/deadline/i.test(error)?'deadline':/overflow|underflow|normalization|numerical/i.test(error)?'numeric-limit':/capacity|limit/i.test(error)?'resource-limit':'error';}
if(solver){terminalCounter=(Reflect.get(solver,'trainer')as{episodes:number}).episodes;terminalFingerprint=solverFingerprint(solver);}else if(reference&&job.kind!=='sampler-trajectory'){terminalCounter=reference.passes;terminalFingerprint=reference.fingerprint();}
write('report.json',{job:index,case:job.case,id:c.id,kind:job.kind,seed:job.seed,status,stage,error,trainingBudgetMs:job.trainingMs,setupMs,trainingMs,observationMs,lastCommitMs,elapsedBeforeCertificationMs,totalInternalElapsedMs:performance.now()-start,terminalCounter,terminalFingerprint,finalStateCaptured:terminalCounter===lastSavedCounter&&terminalFingerprint===lastSavedFingerprint,dimensions:reference?.dimensions,setupStats:reference?.setupStats,points,protocolSha256:sha(join(protocol,'manifest.json')),broadGrade:null,ordinaryPracticeCellsUngraded:64,boundary:'Finite river diagnostic; trajectory training timer excludes setup/capture/evaluation/IO, with internal sampler600000ms deadline. Dense cold timer includes construction+training; full tabulation/certification is after it. Different action/update schedules in adaptive comparisons; no pure chance-only or end-to-end five-second claim.'});
console.log(JSON.stringify({job:index,id:c.id,kind:job.kind,status,points:points.length,trainingMs,finalAverageGains:points.at(-1)?.outputs[0].evaluation.gains}));if(status==='error')process.exitCode=1;

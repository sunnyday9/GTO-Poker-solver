import { mkdirSync,mkdtempSync,writeFileSync,existsSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { JobManager } from '../src/server/job-manager';
import { childExecutor } from '../src/server/child-executor';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import type { SessionJob } from '../src/analysis/session-contract';
const hands=parseText(DEMO_TEXT,'training-integration-demo.txt','',true).hands;
mkdirSync(resolve('output'),{recursive:true});const root=mkdtempSync(join(resolve('output'),'training-recovery-'));
const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function wait(predicate:()=>boolean,message:string,timeout=90000){const started=Date.now();while(!predicate()){if(Date.now()-started>timeout)throw new Error(message);await pause(40);}}
const reports:unknown[]=[];
for(const [name,hand,engine]of [['sampled',hands[2],'outcome-cfr-abstract-v1'],['river',hands[4],'range-vector-ts-cfr-v1']]as const){
  const directory=join(root,name),settings={...DEFAULT_SESSION_SETTINGS,seed:name==='sampled'?8631:8632,passes:1,evaluationSamples:2,secondsPerDecision:2,raiseCap:1};
  const first=new JobManager(directory,childExecutor),job=first.submit(hand,settings);let second:JobManager|undefined;
  try{
    await wait(()=>job.trainingCheckpoint?.engine===engine,`No ${name} checkpoint: ${job.error??job.progress}`);const before=structuredClone(job.trainingCheckpoint!);
    if(name==='sampled'){first.cancel(job.id);await wait(()=>first.activeId===null,'Cancelled child did not exit');first.close();}
    else{first.close();await wait(()=>first.activeId===null,'Stopped child did not exit');}
    second=new JobManager(directory,childExecutor);if(name==='sampled'){if(second.get(job.id)?.state!=='cancelled')throw new Error('User cancellation did not remain paused');second.resume(job.id);}else second.start();
    await wait(()=>second!.get(job.id)?.events?.some(e=>e.type==='training-resumed')??false,`No ${name} trainer resume event`);
    await wait(()=>['completed','error'].includes(second!.get(job.id)?.state??''),`Resumed ${name} job did not finish`);
    const result=second.get(job.id) as SessionJob;if(result.state!=='completed'||result.issues.length||Object.keys(result.results).length!==result.totalDecisions)throw new Error(`${name}: ${result.error??JSON.stringify(result.issues)}`);
    if(existsSync(join(directory,job.id+'.training')))throw new Error('Completed job retained an obsolete trainer file');
    reports.push({name,jobId:job.id,handId:hand.id,checkpoint:before,attempt:result.attempt,decisions:Object.keys(result.results).length,state:result.state,restored:true});console.log(`${name}: resumed attempt ${result.attempt}, ${Object.keys(result.results).length} decisions complete`);
  }finally{first.close();second?.close();}
}
writeFileSync(join(root,'report.json'),JSON.stringify({root,reports},null,2));console.log(`Checkpoint integration evidence: ${root}`);

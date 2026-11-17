import { createHash } from 'node:crypto';
import { mkdirSync,readFileSync,writeFileSync,renameSync,existsSync,readdirSync,unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Hand } from '../domain/types';
import { isDecision } from '../domain/types';
import { handIdentity } from '../analysis/hand-analysis';
import { compileDecisions } from '../analysis/session-model';
import { validateObjective } from '../analysis/objective';
import type { SessionSettings } from '../analysis/session-settings';
import { normalizeSessionSettings } from '../analysis/session-settings';
import { sessionRequestKey } from '../analysis/session-identity';
import { summarizeJob,validateSnapshot } from '../analysis/snapshot-validation';
import type { SessionJob,SessionJobInput,SessionJobSummary,SessionWorkerMessage } from '../analysis/session-contract';
import type { DecisionTrainingCheckpoint } from '../analysis/training-checkpoint';
import { TrainingStore } from './training-store';

export type JobExecutor=(input:SessionJobInput,cached:SessionJob['results'],reply:(message:SessionWorkerMessage)=>void,exit:(error?:string)=>void,checkpoint?:DecisionTrainingCheckpoint)=>{cancel:()=>void};
/** Durable serial scheduling and attempt isolation, independent of HTTP and a particular compute process. */
export class JobManager {
  private jobs=new Map<string,SessionJob>();
  private inputs=new Map<string,SessionJobInput>();
  private active:{id:string;attempt:number;cancel:()=>void}|null=null;
  private stopped=false;
  readonly recoveryWarnings:string[]=[];
  readonly training:TrainingStore;
  constructor(readonly directory:string,readonly execute:JobExecutor){
    mkdirSync(directory,{recursive:true});
    this.training=new TrainingStore(directory);
    for(const file of readdirSync(directory).filter(n=>/^[a-f0-9]{64}\.json$/.test(n))){
      try{const {job,input}=JSON.parse(readFileSync(join(directory,file),'utf8')) as {job:SessionJob;input:SessionJobInput};
        if(job.schema!=='riverlab.session-job.v1'||file!==`${job.id}.json`||!input?.hand||!job.results)throw new Error('Invalid saved job.');
        const objective=validateObjective(input.hand,input.objective);
        this.inputs.set(job.id,{...input,objective});
        if(job.state==='running'){job.state='queued';job.progress='Restored after local solver restart';this.event(job,'recovered','Completed decisions restored; compatible training checkpoints will resume.');}
        try{if(job.state==='completed'){this.training.remove(job.id);job.trainingCheckpoint=undefined;}else job.trainingCheckpoint=this.training.load(job.id)?.summary;}catch(error){job.trainingCheckpoint=undefined;job.checkpointWarning=String(error);this.recoveryWarnings.push(`${job.id}.training: ${String(error)}`);}
        this.jobs.set(job.id,job);
      }catch(error){this.recoveryWarnings.push(`${file}: ${error instanceof Error?error.message:String(error)}`);}
    }
  }
  private path(id:string){return join(this.directory,`${id}.json`);}
  private persist(job:SessionJob){job.updatedAt=new Date().toISOString();const file=this.path(job.id);writeFileSync(`${file}.tmp`,JSON.stringify({job,input:this.inputs.get(job.id)}));renameSync(`${file}.tmp`,file);}
  private event(job:SessionJob,type:string,message:string){job.events=[...(job.events??[]),{at:new Date().toISOString(),type,message}].slice(-100);}
  get activeId(){return this.active?.id??null;}
  get(id:string){return this.jobs.get(id);}
  list():SessionJobSummary[]{return [...this.jobs.values()].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(summarizeJob);}
  submit(hand:Hand,requestedSettings:Partial<SessionSettings>,requested?:unknown,retry=false):SessionJob{
    const settings=normalizeSessionSettings(requestedSettings);
    const objective=validateObjective(hand,requested),compiled=compileDecisions(hand);
    const id=createHash('sha256').update(sessionRequestKey(hand,settings,objective)).digest('hex');
    let job=this.jobs.get(id);
    if(!job){const now=new Date().toISOString();job={schema:'riverlab.session-job.v1',id,handId:hand.id,handIdentity:handIdentity(hand),settings,objective,state:'queued',createdAt:now,updatedAt:now,results:{},totalDecisions:hand.events.filter(isDecision).length,currentCursor:null,progress:'Queued for local analysis',issues:compiled.issues,attempt:0,priority:0,events:[]};
      if(!job.totalDecisions){job.state='error';job.error='No valid betting decisions found.';}
      this.jobs.set(id,job);this.inputs.set(id,{hand,settings,objective});this.event(job,'created','Analysis request saved.');this.persist(job);
    }else if(retry&&['cancelled','error'].includes(job.state)){job.state='queued';job.error=undefined;job.progress='Queued to resume analysis';this.event(job,'resumed','Resuming saved completed decisions.');this.persist(job);}
    this.pump();return job;
  }
  cancel(id:string){const job=this.jobs.get(id);if(!job)return;
    if(['queued','running'].includes(job.state)){job.state='cancelled';this.event(job,'cancelled','Stopped by user.');this.persist(job);if(this.active?.id===id)this.active.cancel();}return job;
  }
  prioritize(id:string){const job=this.jobs.get(id);if(job?.state==='queued'){job.priority=Date.now();this.event(job,'prioritized','Moved ahead of other queued hands.');this.persist(job);}return job;}
  resume(id:string){const input=this.inputs.get(id);return input?this.submit(input.hand,input.settings,input.objective,true):undefined;}
  restore(hand:Hand,input:unknown):SessionJob{
    const job=validateSnapshot(hand,input,true),expected=createHash('sha256').update(sessionRequestKey(hand,job.settings,job.objective)).digest('hex');if(expected!==job.id)throw new Error('Saved study identity does not match its request.');
    job.trainingCheckpoint=undefined;job.checkpointWarning=undefined;
    const existing=this.jobs.get(job.id);if(existing&&(existing.state==='completed'||['queued','running'].includes(existing.state)||Object.keys(existing.results).length>=Object.keys(job.results).length))return existing;
    job.restoredAt=new Date().toISOString();job.events=[];this.event(job,'restored','Restored snapshot; supplied strategy metrics have not been re-evaluated.');this.inputs.set(job.id,{hand,settings:job.settings,objective:job.objective});this.jobs.set(job.id,job);this.persist(job);return job;
  }
  purge(identity:string){let count=0;for(const job of this.jobs.values())if(job.handIdentity===identity){this.cancel(job.id);this.jobs.delete(job.id);this.inputs.delete(job.id);this.training.remove(job.id);for(const path of [this.path(job.id),`${this.path(job.id)}.tmp`])if(existsSync(path))unlinkSync(path);count++;}return count;}
  start(){this.stopped=false;this.pump();}
  close(){this.stopped=true;if(this.active){const job=this.jobs.get(this.active.id);if(job?.state==='running'){job.state='queued';this.event(job,'shutdown','Local solver stopped; completed decisions and saved training are retained.');this.persist(job);}this.active.cancel();}}
  private pump(){
    if(this.stopped||this.active)return;
    const job=[...this.jobs.values()].filter(j=>j.state==='queued').sort((a,b)=>(b.priority??0)-(a.priority??0)||a.createdAt.localeCompare(b.createdAt))[0];if(!job)return;
    const attempt=(job.attempt??0)+1;job.attempt=attempt;job.state='running';this.event(job,'started',`Local analysis attempt ${attempt}.`);this.persist(job);
    // Set the attempt before invoking an adapter: callbacks may be synchronous in tests or future engines.
    const active={id:job.id,attempt,cancel:()=>{}};this.active=active;
    const current=()=>this.active===active&&this.jobs.get(job.id)===job&&job.state==='running';
    const exit=(error?:string)=>{if(this.active!==active)return;if(current()){job.state='error';job.error=error??'Local solver stopped before completing analysis.';this.event(job,'error',job.error);this.persist(job);}this.active=null;this.pump();};
    let checkpoint:DecisionTrainingCheckpoint|undefined;
    try{const saved=this.training.load(job.id);checkpoint=saved?.checkpoint;job.trainingCheckpoint=saved?.summary;}catch(error){job.trainingCheckpoint=undefined;job.checkpointWarning=String(error);this.event(job,'checkpoint-warning','Training checkpoint unavailable; this decision will restart.');this.persist(job);}
    try{const handle=this.execute(this.inputs.get(job.id)!,job.results,message=>{
      if(!current())return;
      if(message.type==='training-checkpoint'){
        try{const previous=job.trainingCheckpoint;job.trainingCheckpoint=this.training.save(job.id,message.checkpoint);job.checkpointWarning=undefined;if(previous?.cursor!==message.checkpoint.cursor)this.event(job,'training-checkpoint','Active decision training checkpoint saved.');this.persist(job);}catch(error){job.checkpointWarning=String(error);this.event(job,'checkpoint-warning','Training checkpoint could not be saved; completed decisions remain available.');this.persist(job);}
      }else if(message.type==='checkpoint-restored'){this.event(job,'training-resumed','Active decision training restored from a compatible checkpoint.');job.progress='Training checkpoint restored';this.persist(job);
      }else if(message.type==='checkpoint-warning'){job.checkpointWarning=message.message;this.event(job,'checkpoint-warning',message.message);this.persist(job);
      }else if(message.type==='progress'){const changed=job.currentCursor!==message.cursor||!!message.results;let retire=false;job.currentCursor=message.cursor;job.progress=message.progress;
        if(message.results){const before=Object.keys(job.results).length;job.results=message.results;if(Object.keys(job.results).length>before)this.event(job,'checkpoint',`${Object.keys(job.results).length} decision results saved.`);if(job.trainingCheckpoint?.engine==='outcome-cfr-abstract-v1'&&job.results[String(job.trainingCheckpoint.cursor)]){retire=true;job.trainingCheckpoint=undefined;}}if(changed)this.persist(job);if(retire)this.retireTraining(job);
      }else if(message.type==='completed'){job.results=message.results;job.issues=message.issues;job.state=Object.keys(job.results).length===job.totalDecisions&&!job.issues.length?'completed':'error';job.error=job.state==='error'?'Some recorded decisions have incomplete coverage.':undefined;job.currentCursor=null;job.progress='Analysis completed';this.event(job,job.state,job.error??'All recorded decision results saved.');if(job.state==='completed'){job.trainingCheckpoint=undefined;job.checkpointWarning=undefined;}this.persist(job);if(job.state==='completed')this.retireTraining(job);
      }else{job.state='error';job.error=message.error;this.event(job,'error',message.error);this.persist(job);}
    },exit,checkpoint);active.cancel=handle.cancel;}catch(error){exit(error instanceof Error?error.message:String(error));}
  }
  private retireTraining(job:SessionJob){try{this.training.remove(job.id);}catch(error){job.checkpointWarning=String(error);this.event(job,'checkpoint-warning','Completed result saved; old training checkpoint cleanup failed.');this.persist(job);}}
}

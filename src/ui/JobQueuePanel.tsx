import { useEffect,useState } from 'react';
import type { SessionJobSummary } from '../analysis/session-contract';
import { tr } from './i18n';
import './tournament-study.css';
import { TrainingCheckpointStatus } from './TrainingCheckpointStatus';
export function JobQueuePanel({onJobChanged}:{onJobChanged?:(jobId:string)=>void|Promise<void>}={}){
  const [open,setOpen]=useState(false),[jobs,setJobs]=useState<SessionJobSummary[]>([]),[error,setError]=useState(''),[warnings,setWarnings]=useState<string[]>([]);
  const refresh=async()=>{try{const [r,health]=await Promise.all([fetch('/api/session-jobs'),fetch('/api/health')]);if(!r.ok)throw new Error('Local job queue is unavailable.');const value=await r.json();if(!Array.isArray(value))throw new Error('Local job queue is unavailable.');setJobs(value);if(health.ok)setWarnings((await health.json()).recoveryWarnings??[]);setError('');}catch(e){setError(e instanceof Error?e.message:String(e));}};
  useEffect(()=>{if(!open)return;void refresh();const timer=setInterval(()=>void refresh(),3000);return()=>clearInterval(timer);},[open]);
  const action=async(job:SessionJobSummary,name:'stop'|'priority'|'resume')=>{try{const r=await fetch(`/api/session-jobs/${job.id}${name==='stop'?'':`/${name}`}`,{method:name==='stop'?'DELETE':'POST'});if(!r.ok)throw new Error('Could not update the local job.');const refreshList=refresh(),refreshStudy=Promise.resolve().then(()=>onJobChanged?.(job.id)).catch(e=>setError(e instanceof Error?e.message:String(e)));await Promise.all([refreshList,refreshStudy]);}catch(e){setError(e instanceof Error?e.message:String(e));}};
  return <section className="queue-panel"><button className="secondary" aria-expanded={open} onClick={()=>setOpen(!open)}>{tr('Background jobs')}{open?` · ${jobs.filter(j=>['running','queued'].includes(j.state)).length}`:''}</button>
    {open&&<div className="queue-panel-body"><p>{tr('One hand runs at a time. Prioritizing a queued hand moves it ahead without interrupting the running hand. Completed decisions survive restarts.')}</p>{error&&<p role="alert">{tr(error)}</p>}{warnings.length>0&&<details><summary>{tr('Cache recovery warnings')} · {warnings.length}</summary>{warnings.map(w=><p key={w}>{w}</p>)}</details>}
      {jobs.slice(0,100).map(job=><article className="queue-item" key={job.id}><div><strong>{job.handId} · {job.objectiveKind==='icm'?`ICM ${job.currency}`:'BB EV'}</strong><span>{tr(job.state)} · {job.completedDecisions} / {job.totalDecisions} · {tr('Attempt')} {job.attempt??0}</span><small>{tr(job.error??job.progress)}</small><TrainingCheckpointStatus job={job}/></div><div>{['queued','running'].includes(job.state)&&<button className="secondary" onClick={()=>void action(job,'stop')}>{tr('Stop')}</button>}{job.state==='queued'&&<button className="secondary" onClick={()=>void action(job,'priority')}>{tr('Prioritize')}</button>}{['cancelled','error'].includes(job.state)&&<button className="secondary" onClick={()=>void action(job,'resume')}>{tr('Resume analysis')}</button>}</div></article>)}
      {!jobs.length&&!error&&<p>{tr('No background jobs yet.')}</p>}{jobs.length>100&&<p>{tr('Showing the 100 most recently updated jobs.')}</p>}
    </div>}
  </section>;
}

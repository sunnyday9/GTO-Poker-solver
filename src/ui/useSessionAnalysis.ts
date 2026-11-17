import { useEffect,useRef,useState } from 'react';
import type { Hand } from '../domain/types';
import { handIdentity } from '../analysis/hand-analysis';
import type { SessionJob } from '../analysis/session-contract';
import { DEFAULT_SESSION_SETTINGS,normalizeSessionSettings,SESSION_PROFILES } from '../analysis/session-settings';
import type { SessionSettings } from '../analysis/session-settings';
import { CHIP_EV,validateObjective } from '../analysis/objective';
import type { AnalysisObjective,StudyConfiguration } from '../analysis/objective';
import { browserJobId } from '../analysis/session-identity';
import { loadSavedStudy } from '../library/saved-studies';
import { loadStudyConfigurations,saveStudyConfiguration,loadSessionSnapshot,saveSessionSnapshot } from '../storage';
export { SESSION_PROFILES } from '../analysis/session-settings';
function initialSettings(){try{return normalizeSessionSettings(JSON.parse(localStorage.getItem('riverlab-session-settings')||'{}'));}catch{return {...DEFAULT_SESSION_SETTINGS};}}
async function responseJob(response:Response):Promise<SessionJob>{const value=await response.json();if(!response.ok)throw new Error(value.error||'Could not open study.');return value;}
interface TrackedStudyRead { handId:string; jobId:string; handIdentity:string; selectionRevision:number }
export function useSessionAnalysis(hands:Hand[],selectedHandId=''){
  const [settings]=useState<SessionSettings>(initialSettings),[jobs,setJobs]=useState<Record<string,SessionJob>>({}),[available,setAvailable]=useState(false),[error,setError]=useState('');
  const jobsRef=useRef(jobs);jobsRef.current=jobs;
  const handsRef=useRef(hands);handsRef.current=hands;
  const [objectivesAvailable,setObjectivesAvailable]=useState(false),[studies,setStudies]=useState<Record<string,StudyConfiguration>>({}),[studiesReady,setStudiesReady]=useState(false);
  const studiesRef=useRef(studies);studiesRef.current=studies;
  const selectionRevisionsRef=useRef(new Map<string,number>()),pendingSelectionsRef=useRef(new Set<string>()),jobReadEpochsRef=useRef(new Map<string,number>());
  const putJob=(handId:string,job:SessionJob)=>{const next={...jobsRef.current,[handId]:job};jobsRef.current=next;setJobs(next);};
  const removeJob=(handId:string)=>{const next={...jobsRef.current};delete next[handId];jobsRef.current=next;setJobs(next);};
  useEffect(()=>{let disposed=false;void loadStudyConfigurations().then(values=>{if(!disposed){setStudies(Object.fromEntries(values.map(v=>[v.handId,v])));setStudiesReady(true);}}).catch(e=>setError(String(e)));return()=>{disposed=true;};},[]);
  const configurationFor=(hand:Hand)=>studies[hand.id]?.handIdentity===handIdentity(hand)?studies[hand.id]:undefined;
  const objectiveFor=(hand:Hand):AnalysisObjective=>configurationFor(hand)?.objective??CHIP_EV;
  const settingsFor=(hand:Hand):SessionSettings=>configurationFor(hand)?.settings??settings;
  const handKey=JSON.stringify(hands.map(h=>handIdentity(h)));
  const remember=async(hand:Hand,job:SessionJob)=>{await saveSessionSnapshot(hand,job).catch(e=>setError(String(e)));};
  const captureTrackedStudyRead=(handId:string,jobId:string):TrackedStudyRead|null=>{
    if(pendingSelectionsRef.current.has(handId))return null;
    const hand=handsRef.current.find(candidate=>candidate.id===handId),job=jobsRef.current[handId];
    if(!hand||!job||job.id!==jobId||job.handId!==handId)return null;
    const identity=handIdentity(hand);if(job.handIdentity!==identity)return null;
    const config=studiesRef.current[handId];
    if(config?.handIdentity===identity&&config.activeJobId&&config.activeJobId!==jobId)return null;
    return {handId,jobId,handIdentity:identity,selectionRevision:selectionRevisionsRef.current.get(handId)??0};
  };
  const matchesTrackedStudyRead=async(context:TrackedStudyRead):Promise<boolean>=>{
    const isCurrent=()=>{
      if(pendingSelectionsRef.current.has(context.handId)||(selectionRevisionsRef.current.get(context.handId)??0)!==context.selectionRevision)return false;
      const hand=handsRef.current.find(candidate=>candidate.id===context.handId),job=jobsRef.current[context.handId];
      if(!hand||handIdentity(hand)!==context.handIdentity||!job||job.id!==context.jobId||job.handId!==context.handId||job.handIdentity!==context.handIdentity)return false;
      const saved=studiesRef.current[context.handId],config=saved?.handIdentity===context.handIdentity?saved:undefined;
      return !config?.activeJobId||config.activeJobId===context.jobId;
    };
    if(!isCurrent())return false;
    const hand=handsRef.current.find(candidate=>candidate.id===context.handId)!;
    const saved=studiesRef.current[context.handId],config=saved?.handIdentity===context.handIdentity?saved:undefined;
    const expectedId=await browserJobId(hand,config?.settings??settings,config?.objective??CHIP_EV);
    return expectedId===context.jobId&&isCurrent();
  };
  const refreshTrackedJob=async(jobId:string,onlyHandId?:string,isActive:()=>boolean=()=>true)=>{
    const handId=onlyHandId??Object.entries(jobsRef.current).find(([,job])=>job.id===jobId)?.[0];
    if(!handId)return;
    const context=captureTrackedStudyRead(handId,jobId);if(!context)return;
    const epoch=(jobReadEpochsRef.current.get(jobId)??0)+1;jobReadEpochsRef.current.set(jobId,epoch);
    const value=await responseJob(await fetch(`/api/session-jobs/${jobId}`));
    if(!isActive()||jobReadEpochsRef.current.get(jobId)!==epoch||value.id!==jobId||value.handId!==context.handId||value.handIdentity!==context.handIdentity)return;
    if(!await matchesTrackedStudyRead(context)||!isActive()||jobReadEpochsRef.current.get(jobId)!==epoch)return;
    const hand=handsRef.current.find(candidate=>candidate.id===context.handId);if(!hand)return;
    putJob(context.handId,value);await remember(hand,value);
  };
  const refreshTrackedJobRef=useRef(refreshTrackedJob);refreshTrackedJobRef.current=refreshTrackedJob;
  const refreshJob=async(jobId:string)=>{try{await refreshTrackedJob(jobId);}catch(e){setError(e instanceof Error?e.message:String(e));}};
  useEffect(()=>{let disposed=false;const check=()=>fetch('/api/health').then(r=>r.ok?r.json():Promise.reject()).then(v=>{if(!disposed){setAvailable(v.engine==='local-multistreet-v1');setObjectivesAvailable(v.protocol>=2&&v.capabilities?.objectives===true);}}).catch(()=>{if(!disposed)setAvailable(false);});void check();const timer=setInterval(check,5000);return()=>{disposed=true;clearInterval(timer);};},[]);
  useEffect(()=>{
    if(!studiesReady)return;let disposed=false;
    for(const hand of hands)void(async()=>{
      try{
        const config=configurationFor(hand),objective=objectiveFor(hand),budget=settingsFor(hand),id=await browserJobId(hand,budget,objective);
        if(config?.activeJobId&&config.activeJobId!==id)throw new Error('Saved study identity does not match its request.');
        const cached=await loadSessionSnapshot(id);
        if(cached){if(!disposed)putJob(hand.id,cached);if(cached.state==='completed'||cached.restoredAt||config?.activeJobId)return;}
        if(!available||disposed)return;
        if(objective.kind!=='chip-ev'&&!objectivesAvailable)throw new Error('Restart the local solver to enable tournament objectives.');
        const job=await responseJob(await fetch('/api/session-jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hand,settings:budget,objective})}));
        if(!disposed){putJob(hand.id,job);await remember(hand,job);}
      }catch(e){if(!disposed)setError(e instanceof Error?e.message:String(e));}
    })();return()=>{disposed=true;};
  },[available,handKey,studiesReady,objectivesAvailable,JSON.stringify(studies)]);
  useEffect(()=>{
    let disposed=false,busy=false,offset=0;const poll=async()=>{if(busy||!available)return;busy=true;
      try{const all=Object.values(jobsRef.current).filter(j=>['queued','running'].includes(j.state));const batch=[...all.slice(offset),...all.slice(0,offset)].slice(0,20);offset=all.length?(offset+20)%all.length:0;
        const selected=all.find(j=>j.handId===selectedHandId),pending=[...new Map([...(selected?[selected]:[]),...batch].map(j=>[j.id,j])).values()];
        await Promise.allSettled(pending.map(job=>refreshTrackedJobRef.current(job.id,job.handId,()=>!disposed)));
      }finally{busy=false;}};const timer=setInterval(()=>void poll(),1500);return()=>{disposed=true;clearInterval(timer);};
  },[selectedHandId,available,handKey]);
  const saveSelection=async(hand:Hand,objective:AnalysisObjective,budget:SessionSettings,activeJobId?:string)=>{
    const revision=(selectionRevisionsRef.current.get(hand.id)??0)+1;selectionRevisionsRef.current.set(hand.id,revision);pendingSelectionsRef.current.add(hand.id);
    const record:StudyConfiguration={handId:hand.id,handIdentity:handIdentity(hand),objective,settings:budget,activeJobId,updatedAt:new Date().toISOString()};
    try{await saveStudyConfiguration(record);if(selectionRevisionsRef.current.get(hand.id)!==revision)return false;studiesRef.current={...studiesRef.current,[hand.id]:record};setStudies(previous=>({...previous,[hand.id]:record}));setError('');return true;}
    finally{if(selectionRevisionsRef.current.get(hand.id)===revision)pendingSelectionsRef.current.delete(hand.id);}
  };
  const openSaved=async(hand:Hand,id:string)=>{
    const job=await loadSavedStudy(hand,id);
    await remember(hand,job);if(await saveSelection(hand,job.objective??CHIP_EV,job.settings,id))putJob(hand.id,job!);
  };
  const profile=async(name:string,hand:Hand)=>{const budget=SESSION_PROFILES[name];if(!budget)return;if(await saveSelection(hand,objectiveFor(hand),budget))removeJob(hand.id);};
  const cancel=async(handId:string)=>{try{const job=jobsRef.current[handId],hand=handsRef.current.find(h=>h.id===handId);if(!job||!hand)return;const value=await responseJob(await fetch(`/api/session-jobs/${job.id}`,{method:'DELETE'}));jobReadEpochsRef.current.set(job.id,(jobReadEpochsRef.current.get(job.id)??0)+1);putJob(handId,value);await remember(hand,value);}catch(e){setError(e instanceof Error?e.message:String(e));}};
  const retry=async(hand:Hand)=>{try{
    const snapshot=jobsRef.current[hand.id];if(snapshot?.restoredAt)await responseJob(await fetch('/api/session-jobs/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hand,snapshot})}));
    const job=await responseJob(await fetch('/api/session-jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hand,settings:settingsFor(hand),objective:objectiveFor(hand),retry:true})}));putJob(hand.id,job);await remember(hand,job);
  }catch(e){setError(e instanceof Error?e.message:String(e));}};
  const configure=async(hand:Hand,requested:AnalysisObjective)=>{const objective=validateObjective(hand,requested);if(await saveSelection(hand,objective,settingsFor(hand)))removeJob(hand.id);};
  const prioritize=async(handId:string)=>{const job=jobsRef.current[handId];if(job)await fetch(`/api/session-jobs/${job.id}/priority`,{method:'POST'}).catch(()=>setError('Could not prioritize analysis.'));};
  return {jobs,available,error,settings,settingsFor,profile,cancel,retry,configure,objectiveFor,studiesReady,prioritize,objectivesAvailable,openSaved,refreshJob};
}

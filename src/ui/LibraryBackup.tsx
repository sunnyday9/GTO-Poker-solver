import { useEffect,useRef,useState } from 'react';
import { exportLibrary,restoreLibrary } from '../storage';
import { encodeArchive,readArchive,mergeArchive } from '../library/archive';
import type { ParsedArchive,RestoreSummary } from '../library/archive';
import type { SessionJob,SessionJobSummary } from '../analysis/session-contract';
import { handIdentity } from '../analysis/hand-analysis';
import { tr } from './i18n';
const labels:Record<keyof RestoreSummary,string>={addedHands:'New hands',duplicateHands:'Matching hands',conflictingHands:'Conflicting hands preserved',restoredNotes:'Notes and bookmarks',restoredSetups:'Study setups',restoredRiverStudies:'River studies',restoredSnapshots:'Computed studies',preservedExisting:'Existing records preserved'};
export function LibraryBackup({onClose,beforeRestore,jobs}:{onClose:()=>void;beforeRestore:()=>void;jobs:Record<string,SessionJob>}){
  const dialog=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null);
  const [parsed,setParsed]=useState<ParsedArchive>(),[replace,setReplace]=useState(false),[preview,setPreview]=useState<RestoreSummary>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{dialog.current?.showModal();},[]);
  useEffect(()=>{let active=true;if(parsed)void exportLibrary().then(current=>{if(active)setPreview(mergeArchive(current,parsed.library,replace).summary);});return()=>{active=false;};},[parsed,replace]);
  const backup=async()=>{setBusy(true);setError('');try{
    const library=await exportLibrary();
    for(const job of Object.values(jobs)){
      const hand=library.hands.find(h=>h.id===job.handId);if(!hand||handIdentity(hand)!==job.handIdentity)continue;
      const record={handId:hand.id,handIdentity:job.handIdentity,objective:job.objective??{kind:'chip-ev' as const},settings:job.settings,activeJobId:job.id,updatedAt:new Date().toISOString()};
      const index=library.studies.findIndex(s=>s.handId===hand.id);if(index<0)library.studies.push(record);else library.studies[index]=record;
    }
    // Include every compatible server variant, not only the currently selected matrix.
    try{const response=await fetch('/api/session-jobs');if(response.ok){const payload=await response.json();const summaries:SessionJobSummary[]=Array.isArray(payload)?payload:payload.jobs??[];
      for(const summary of summaries){const hand=library.hands.find(h=>h.id===summary.handId);if(!hand)continue;const r=await fetch(`/api/session-jobs/${summary.id}`);if(!r.ok)continue;const job:SessionJob=await r.json();if(job.handIdentity!==handIdentity(hand))continue;const index=library.snapshots.findIndex(j=>j.id===job.id);if(index<0)library.snapshots.push(job);else if(job.updatedAt>library.snapshots[index].updatedAt)library.snapshots[index]=job;}
    }}catch{/* Browser snapshots remain available when the local solver is stopped. */}
    const bytes=await encodeArchive(library),url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'}));const anchor=document.createElement('a');anchor.href=url;anchor.download='riverlab-backup.zip';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){setError(String(e));}finally{setBusy(false);}};
  const choose=async(value:File)=>{setBusy(true);setParsed(undefined);setPreview(undefined);setError('');try{setParsed(await readArchive(value));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  const restore=async()=>{if(!parsed)return;setBusy(true);setError('');try{beforeRestore();await restoreLibrary(parsed.library,replace);location.reload();}catch(e){setError(String(e));setBusy(false);}};
  return <dialog ref={dialog} className="backup-dialog" onCancel={e=>{if(busy)e.preventDefault();else onClose();}} aria-labelledby="backup-title"><h2 id="backup-title">{tr('Backup and restore')}</h2><p>{tr('Keep hands, original text, notes, tournament setups and computed strategies in one portable ZIP. Maximum 128 MB.')}</p><div className="backup-actions"><button className="primary" disabled={busy} onClick={()=>void backup()}>{tr('Download backup')}</button><button className="secondary" disabled={busy} onClick={()=>file.current?.click()}>{tr('Choose backup')}</button><input ref={file} hidden type="file" accept=".zip,.json" aria-label={tr('Backup file')} onChange={e=>{const value=e.target.files?.[0];if(value)void choose(value);e.target.value='';}}/></div>
    {busy&&<p role="status">{tr('Working…')}</p>}{error&&<p role="alert">{tr(error)}</p>}
    {preview&&<section><h3>{tr('Restore preview')}</h3><p>{tr('Conflicting hands and original files are always preserved. Restored unfinished studies stay paused.')}</p><dl className="backup-counts">{Object.entries(preview).map(([key,value])=><div key={key}><dt>{tr(labels[key as keyof RestoreSummary])}</dt><dd>{value}</dd></div>)}</dl><label className="backup-replace"><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/>{tr('Replace existing notes, setups and computed studies for matching hands')}</label>{parsed?.warnings.length? <details><summary>{tr('Backup compatibility notes')} ({parsed.warnings.length})</summary><ul>{parsed.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>:null}<p>{tr('Imported strategy metrics are supplied by the backup and have not been re-evaluated.')}</p><button className="primary" disabled={busy} onClick={()=>void restore()}>{tr('Restore and reopen library')}</button></section>}
    <button className="secondary" disabled={busy} onClick={onClose}>{tr('Close')}</button></dialog>;
}

import type { Hand } from '../domain/types';
import type { SessionJob } from '../analysis/session-contract';
import { browserJobId } from '../analysis/session-identity';
import { validateSnapshot } from '../analysis/snapshot-validation';
import { loadSessionSnapshot,saveSessionSnapshot } from '../storage';

/** Viewing a snapshot uses reads only; it never submits, restores or resumes training. */
export async function loadSavedStudy(hand:Hand,id:string,refresh=false):Promise<SessionJob>{
  if(!/^[a-f0-9]{64}$/.test(id))throw new Error('Invalid saved study ID.');
  let snapshot=await loadSessionSnapshot(id);
  if(refresh||!snapshot||['queued','running'].includes(snapshot.state)){
    try{const response=await fetch(`/api/session-jobs/${id}`);if(!response.ok)throw new Error('Could not load saved study.');snapshot=await response.json();}
    catch{if(!snapshot)throw new Error('This study is not cached in this browser. Connect to the local solver to load it.');}
  }
  const job=validateSnapshot(hand,snapshot);
  if(job.id!==id||await browserJobId(hand,job.settings,job.objective)!==id)throw new Error('Saved study identity does not match its request.');
  await saveSessionSnapshot(hand,job);return job;
}

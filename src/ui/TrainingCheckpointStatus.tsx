import type { SessionJob } from '../analysis/session-contract';
import { tr } from './i18n';
export function TrainingCheckpointStatus({job}:{job:Pick<SessionJob,'trainingCheckpoint'|'checkpointWarning'>}){
  const checkpoint=job.trainingCheckpoint;
  return <>{checkpoint&&<div className="training-checkpoint-status"><strong>{tr('Training checkpoint saved')}</strong><span>{tr('Decision')} #{checkpoint.cursor+1} · {checkpoint.iterations!==undefined?`${checkpoint.iterations.toLocaleString()} ${tr('iterations')}`:`${(checkpoint.passes??0).toFixed(2)} ${tr('passes')} · ${(checkpoint.episodes??0).toLocaleString()} ${tr('episodes')}`} · {(checkpoint.bytes/1048576).toFixed(1)} MB · {checkpoint.savedAt.slice(11,19)} UTC</span><p>{tr('Resume continues saved training. Evaluation restarts if interrupted. Trainer state stays in this local server; library backups contain computed results only.')}</p></div>}{job.checkpointWarning&&<p className="checkpoint-warning" role="status">{tr('Training checkpoint warning')}: {tr(job.checkpointWarning)}</p>}</>;
}

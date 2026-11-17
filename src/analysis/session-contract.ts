import type { Hand } from '../domain/types';
import type { AnalysisObjective } from './objective';
import type { SampledDecision,SessionSettings } from '../solver/session-solver';
import type { DecisionTrainingCheckpoint,TrainingCheckpointSummary } from './training-checkpoint';
export interface JobEvent { at:string;type:string;message:string }
export interface SessionJob {
  schema:'riverlab.session-job.v1';id:string;handId:string;handIdentity:string;settings:SessionSettings;objective?:AnalysisObjective;
  state:'queued'|'running'|'completed'|'cancelled'|'error';createdAt:string;updatedAt:string;
  results:Record<string,SampledDecision>;totalDecisions:number;currentCursor:number|null;progress:string;error?:string;
  issues:{cursor:number;street:string;error:string}[];attempt?:number;priority?:number;events?:JobEvent[];
  restoredAt?:string;
  trainingCheckpoint?:TrainingCheckpointSummary;checkpointWarning?:string;
}
export interface SessionJobInput { hand:Hand;settings:SessionSettings;objective?:AnalysisObjective }
export type SessionWorkerMessage={type:'progress';results?:Record<string,SampledDecision>;cursor:number|null;progress:string}|{type:'completed';results:Record<string,SampledDecision>;issues:SessionJob['issues']}|{type:'error';error:string}|{type:'training-checkpoint';sequence:number;checkpoint:DecisionTrainingCheckpoint}|{type:'checkpoint-warning';message:string}|{type:'checkpoint-restored';cursor:number;engine:DecisionTrainingCheckpoint['engine']};
export type SessionJobSummary=Pick<SessionJob,'id'|'handId'|'state'|'createdAt'|'updatedAt'|'currentCursor'|'progress'|'error'|'totalDecisions'|'attempt'|'priority'|'settings'|'trainingCheckpoint'|'checkpointWarning'> & {completedDecisions:number;objectiveKind:'chip-ev'|'icm';currency?:string};

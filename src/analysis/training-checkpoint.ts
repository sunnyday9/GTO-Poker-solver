import type { SampledTrainingCheckpoint,SampledDecision } from '../solver/session-solver';
import type { RiverTrainingCheckpoint } from '../solver/browser-session';
export type DecisionTrainingCheckpoint={schema:'riverlab.decision-training.v1';cursor:number;phase:'training'|SampledDecision['phase']} & (
  {engine:'outcome-cfr-abstract-v1';state:SampledTrainingCheckpoint}|{engine:'range-vector-ts-cfr-v1';state:RiverTrainingCheckpoint});
export interface TrainingCheckpointSummary {cursor:number;engine:DecisionTrainingCheckpoint['engine'];savedAt:string;bytes:number;elapsedMs:number;passes?:number;episodes?:number;iterations?:number}

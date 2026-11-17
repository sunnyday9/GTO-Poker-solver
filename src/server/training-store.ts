import { serialize,deserialize } from 'node:v8';
import { createHash } from 'node:crypto';
import { writeFileSync,readFileSync,renameSync,existsSync,unlinkSync,statSync } from 'node:fs';
import { join } from 'node:path';
import type { DecisionTrainingCheckpoint,TrainingCheckpointSummary } from '../analysis/training-checkpoint';
const MAGIC=Buffer.from('RIVTRAIN');
export const MAX_TRAINING_FILE_BYTES=128*1024*1024;
export class TrainingStore {
  constructor(readonly directory:string){}
  private path(id:string){if(!/^[a-f0-9]{64}$/.test(id))throw new Error('Invalid training checkpoint identity.');return join(this.directory,`${id}.training`);}
  summary(value:DecisionTrainingCheckpoint,savedAt:string,bytes:number):TrainingCheckpointSummary{
    if(value?.schema!=='riverlab.decision-training.v1'||!Number.isInteger(value.cursor)||value.cursor<0||!['training','sample-budget','time-budget','resource-limit','target-reached','iteration-budget'].includes(value.phase))throw new Error('Unsupported training checkpoint.');
    if(value.engine==='outcome-cfr-abstract-v1'&&value.state?.schema==='riverlab.sampled-training.v1')return {cursor:value.cursor,engine:value.engine,savedAt,bytes,elapsedMs:value.state.elapsedMs,passes:value.state.passes,episodes:value.state.trainer.episodes};
    if(value.engine==='range-vector-ts-cfr-v1'&&value.state?.schema==='riverlab.river-session-training.v1')return {cursor:value.cursor,engine:value.engine,savedAt,bytes,elapsedMs:value.state.elapsedMs,iterations:value.state.engine.iterations};
    throw new Error('Unsupported training checkpoint engine.');
  }
  save(id:string,checkpoint:DecisionTrainingCheckpoint):TrainingCheckpointSummary{
    const savedAt=new Date().toISOString();this.summary(checkpoint,savedAt,0);
    const payload=serialize({schema:'riverlab.training-file.v1',id,savedAt,checkpoint});if(payload.length+40>MAX_TRAINING_FILE_BYTES)throw new Error('Training checkpoint exceeds the 128 MB limit.');
    const file=this.path(id),bytes=Buffer.concat([MAGIC,createHash('sha256').update(payload).digest(),payload]);writeFileSync(`${file}.tmp`,bytes);renameSync(`${file}.tmp`,file);return this.summary(checkpoint,savedAt,bytes.length);
  }
  load(id:string):{checkpoint:DecisionTrainingCheckpoint;summary:TrainingCheckpointSummary}|undefined{
    const file=this.path(id);if(!existsSync(file))return;
    if(statSync(file).size>MAX_TRAINING_FILE_BYTES)throw new Error('Training checkpoint exceeds the 128 MB limit.');
    const bytes=readFileSync(file),payload=bytes.subarray(40);
    if(bytes.length<40||!bytes.subarray(0,8).equals(MAGIC)||!bytes.subarray(8,40).equals(createHash('sha256').update(payload).digest()))throw new Error('Training checkpoint checksum failed.');
    const data=deserialize(payload);if(data?.schema!=='riverlab.training-file.v1'||data.id!==id||typeof data.savedAt!=='string'||!Number.isFinite(Date.parse(data.savedAt)))throw new Error('Training checkpoint belongs to a different request.');
    return {checkpoint:data.checkpoint,summary:this.summary(data.checkpoint,data.savedAt,bytes.length)};
  }
  remove(id:string):void{const file=this.path(id);for(const name of [file,`${file}.tmp`])if(existsSync(name))unlinkSync(name);}
}

import { solveSessionHand } from './session-job';
import type { Hand } from '../domain/types';
import type { SessionSettings } from '../solver/session-solver';
import type { AnalysisObjective } from '../analysis/objective';
import type { DecisionTrainingCheckpoint } from '../analysis/training-checkpoint';
process.on('disconnect',()=>process.exit(0));
let sequence=0;const pending=new Map<number,()=>void>();
process.on('message',(message:{type?:string;sequence?:number})=>{if(message.type==='checkpoint-ack'&&message.sequence!==undefined){pending.get(message.sequence)?.();pending.delete(message.sequence);}});
process.once('message',(message:{hand:Hand;settings:SessionSettings;objective?:AnalysisObjective;cached?:Parameters<typeof solveSessionHand>[3];checkpoint?:DecisionTrainingCheckpoint})=>{
  let count=-1;
  void solveSessionHand(message.hand,message.settings,(results,cursor,progress)=>{
    const next=Object.keys(results).length;if(process.connected)process.send?.({type:'progress',...(next!==count?{results}:{}),cursor,progress});count=next;
  },message.cached,message.objective,{checkpoint:message.checkpoint,save:checkpoint=>new Promise<void>((resolve,reject)=>{const next=++sequence;pending.set(next,resolve);if(!process.connected){reject(new Error('Local solver parent disconnected.'));return;}process.send?.({type:'training-checkpoint',sequence:next,checkpoint},error=>{if(error){pending.delete(next);reject(error);}});}),warning:message=>process.send?.({type:'checkpoint-warning',message}),restored:(cursor,engine)=>process.send?.({type:'checkpoint-restored',cursor,engine})}).then(result=>{process.send?.({type:'completed',...result},()=>process.disconnect());}).catch(error=>{process.send?.({type:'error',error:error instanceof Error?error.message:String(error)},()=>process.disconnect());});
});

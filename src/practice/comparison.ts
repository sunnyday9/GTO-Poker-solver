import { trainingSupport,type TrainingContext } from './training-support';

export interface ComparisonRequest {
 key:string;recordedAction:string;objective:'chip-ev'|'icm';unit:'BB'|'prize-units';
 engine:string;policySourceDigest:string;gameHash:string;rangesHash:string;baseline:string;
 actionAbstraction:string[];maximumGapHalfWidth:number;assumptions:string[];
}
export interface ComparisonResult extends ComparisonRequest {
 origin:'local'|'supplied';referenceComplete:boolean;
 actions:{id:string;ev:number}[];
 differences:{higher:string;lower:string;ev:number;interval95:[number,number]}[];
}
export type ComparisonOutcome=
 | {status:'cancelled'}
 | {status:'unavailable';reason:string}
 | {status:'compared';estimatedGap:number;gapInterval95:[number,number];unit:ComparisonRequest['unit'];bestAction:string|null;resolved:boolean;assumptions:string[]};
export type ComparisonExecutor=(request:ComparisonRequest,signal:AbortSignal)=>Promise<ComparisonResult>;
export interface ComparisonWorkerPort {
 postMessage:(request:ComparisonRequest)=>void;terminate:()=>void;
 onmessage:((event:MessageEvent)=>void)|null;
 onerror:((event:ErrorEvent)=>void)|null;
}
export function comparisonAvailability(context:TrainingContext){const support=trainingSupport(context);return {available:support.canCompare,reason:support.reason,mode:support.mode};}
const unavailable=(reason:string):ComparisonOutcome=>({status:'unavailable',reason});
const finite=(value:number)=>Number.isFinite(value);
/** Validates one exact study contract. This calculation cannot enable product support. */
export function reviewComparison(request:ComparisonRequest,result:ComparisonResult):ComparisonOutcome {
 if(!request.actionAbstraction.includes(request.recordedAction))return unavailable('missing-recorded-action');
 if(!result||typeof result!=='object'||!Array.isArray(result.actions)||!Array.isArray(result.differences)||!Array.isArray(result.actionAbstraction))return unavailable('malformed-result');
 const fields=['key','objective','unit','engine','policySourceDigest','gameHash','rangesHash','baseline'] as const;
 if(fields.some(key=>request[key]!==result[key])||!result.referenceComplete)return unavailable('study-mismatch');
 if(result.origin!=='local')return unavailable('supplied-evidence');
 if(request.objective==='icm'&&request.unit!=='prize-units'||request.objective==='chip-ev'&&request.unit!=='BB'||!finite(request.maximumGapHalfWidth)||request.maximumGapHalfWidth<0)return unavailable('invalid-units-or-bound');
 const ids=request.actionAbstraction;
 if(ids.length<2||ids.length>16||new Set(ids).size!==ids.length||result.actions.length!==ids.length||result.actions.some(a=>!a||!ids.includes(a.id)||!finite(a.ev))||new Set(result.actions.map(a=>a.id)).size!==ids.length)return unavailable('incomplete-actions');
 if(result.actionAbstraction.length!==ids.length||new Set(result.actionAbstraction).size!==ids.length||result.actionAbstraction.some(id=>!ids.includes(id)))return unavailable('study-mismatch');
 const pair=new Map<string,{ev:number;interval95:[number,number]}>();
 for(const difference of result.differences){
  if(!difference||!Array.isArray(difference.interval95)||difference.interval95.length!==2)return unavailable('invalid-action-gap');
  const a=result.actions.find(a=>a.id===difference.higher),b=result.actions.find(a=>a.id===difference.lower),[lo,hi]=difference.interval95;
  if(!a||!b||a===b||![difference.ev,lo,hi].every(finite)||lo>difference.ev||hi<difference.ev||Math.abs(difference.ev-(a.ev-b.ev))>1e-9||pair.has(a.id+'\0'+b.id))return unavailable('invalid-action-gap');
  if((hi-lo)/2>request.maximumGapHalfWidth+1e-12)return unavailable('uncertain-action-gap');
  pair.set(a.id+'\0'+b.id,{ev:difference.ev,interval95:[lo,hi]});
  pair.set(b.id+'\0'+a.id,{ev:-difference.ev,interval95:[-hi,-lo]});
 }
 if(pair.size!==ids.length*(ids.length-1))return unavailable('incomplete-action-gaps');
 const recorded=result.actions.find(a=>a.id===request.recordedAction)!;
 const highest=result.actions.reduce((best,a)=>a.ev>best.ev?a:best);
 const unique=result.actions.every(a=>a.id===highest.id||pair.get(highest.id+'\0'+a.id)!.interval95[0]>0);
 const gap=highest.id===recorded.id?{ev:0,interval95:[0,0] as [number,number]}:pair.get(highest.id+'\0'+recorded.id)!;
 return {status:'compared',estimatedGap:Math.max(0,gap.ev),gapInterval95:gap.interval95,unit:request.unit,bestAction:unique?highest.id:null,resolved:unique,assumptions:[...request.assumptions]};
}
/** Executor adapters must terminate their worker when this signal aborts. Late results are ignored. */
export function runBoundedComparison(request:ComparisonRequest,execute:ComparisonExecutor,options:{signal?:AbortSignal;timeoutMs?:number}={}):Promise<ComparisonOutcome> {
 const timeout=options.timeoutMs??5000;
 if(!Number.isFinite(timeout)||timeout<=0||timeout>10000)return Promise.resolve(unavailable('invalid-budget'));
 if(options.signal?.aborted)return Promise.resolve({status:'cancelled'});
 const contract=structuredClone(request);
 const controller=new AbortController();
 return new Promise(resolve=>{
  let finished=false;
  const complete=(outcome:ComparisonOutcome)=>{if(finished)return;finished=true;clearTimeout(timer);options.signal?.removeEventListener('abort',cancel);controller.abort();resolve(outcome);};
  const cancel=()=>complete({status:'cancelled'});
  const timer=setTimeout(()=>complete(unavailable('timeout')),timeout);
  options.signal?.addEventListener('abort',cancel,{once:true});
  try{Promise.resolve(execute(structuredClone(contract),controller.signal)).then(result=>{if(!finished){try{complete(reviewComparison(contract,result));}catch{complete(unavailable('malformed-result'));}}},()=>complete(unavailable('executor-error')));}catch{complete(unavailable('executor-error'));}
 });
}
/** Public worker boundary: cancellation and deadlines release the actual worker. */
export function comparisonWorkerExecutor(createWorker:()=>ComparisonWorkerPort):ComparisonExecutor {
 return (request,signal)=>new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new Error('Cancelled'));return;}
  let worker:ComparisonWorkerPort;
  try{worker=createWorker();}catch(error){reject(error);return;}
  const cleanup=()=>{signal.removeEventListener('abort',cancel);worker.terminate();};
  const cancel=()=>{cleanup();reject(new Error('Cancelled'));};
  signal.addEventListener('abort',cancel,{once:true});
  worker.onmessage=event=>{cleanup();resolve(event.data as ComparisonResult);};
  worker.onerror=event=>{event.preventDefault();cleanup();reject(new Error(event.message));};
  try{worker.postMessage(request);}catch(error){cleanup();reject(error);}
 });
}

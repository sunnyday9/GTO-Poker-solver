import { gradeExercise, isResponse, type Exercise, type ExerciseRole, type Grade, type Response } from './exercises';

export type Provenance = { kind:'local'; origin:string } | { kind:'imported'; origin:string; importedAt:number; originalKind:'local'|'imported' };
export type AttemptContext = 'course'|'review'|'diagnostic';
export type Attempt = { id:string; exerciseId:string; variantId:string; conceptId:string; unitId:string; version:number; role:ExerciseRole; basis:Exercise['basis']; seed:number; startedAt:number; submittedAt:number; response:Response; grade:Grade; hints:0|1|2; revealed:boolean; exposedBefore:boolean; confidence?:number; context?:AttemptContext; source:Provenance };
export type Exposure = { seen:number; submitted:number; firstAt:number; lastAt:number; hints:0|1|2; revealed:boolean; sessionId:string; imported:boolean };
export type AttemptSession = { id:string; key:string; startedAt:number; exposedBefore:boolean; seed:number; activityId?:string };
export type ExerciseDraft = { response:Response; confidence?:number };
export type DurableExerciseSession = AttemptSession & ExerciseDraft & { schema:1; activityId:string; exerciseId:string; variantId:string; conceptId:string; unitId:string; version:number; kind:Exercise['kind']; hints:0|1|2; revealed:boolean; source:Provenance; submittedAt?:number; attemptId?:string };
export type LearningRecords = { attempts:Attempt[]; exposures:Record<string,Exposure>; viewed:Record<string,number>; archived:Record<string,{attempts:number;correct:number;assisted:number}>; sessions?:Record<string,DurableExerciseSession> };
export const MAX_ATTEMPTS=512;
export const MAX_EXERCISE_SESSIONS=512;
export const emptyLearning = ():LearningRecords => ({attempts:[],exposures:{},viewed:{},archived:{},sessions:{}});
export const exposureKey=(e:Pick<Exercise,'id'|'version'>)=>`${e.id}@${e.version}`;
export const defaultExerciseResponse=(e:Exercise):Response=>e.kind==='numeric'?{value:'',unit:e.field.unit}:e.kind==='table'?Object.fromEntries(e.fields.map(f=>[f.id,{value:'',unit:f.unit}])):e.kind==='cards'?[]:'';
const matchesContent=(s:DurableExerciseSession,e:Exercise)=>s.exerciseId===e.id&&s.version===e.version&&s.conceptId===e.conceptId&&s.variantId===e.variantId&&s.kind===e.kind&&s.unitId===e.unitId;
function matchesSession(s:DurableExerciseSession,e:Exercise){
 if(!matchesContent(s,e))return false;
 const number=(v:unknown)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&'value'in v&&'unit'in v&&typeof v.value==='string'&&typeof v.unit==='string';
 if(e.kind==='numeric')return number(s.response);
 if(e.kind==='table')return !!s.response&&typeof s.response==='object'&&!Array.isArray(s.response)&&e.fields.every(f=>number((s.response as Record<string,unknown>)[f.id]))&&Object.keys(s.response).length===e.fields.length;
 if(e.kind==='cards')return Array.isArray(s.response)&&new Set(s.response).size===s.response.length&&s.response.every(c=>e.cards.includes(c));
 return typeof s.response==='string'&&(s.response===''||e.options.some(o=>o.id===s.response));
}
/** Activity ownership is separate from the exercise's shared exposure history. */
export function isExerciseSessionCurrent(state:LearningRecords,session:AttemptSession):boolean {
 const exposure=state.exposures[session.key];if(!exposure)return false;
 if(!session.activityId)return exposure.sessionId===session.id;
 const saved=state.sessions?.[session.id];
 if(!saved||saved.key!==session.key||saved.activityId!==session.activityId)return false;
 // Completed identities remain safe to replay idempotently. Only a newer opening
 // of this same exercise in this same activity can supersede an unfinished one.
 return saved.submittedAt!==undefined||Object.values(state.sessions??{}).filter(s=>s.key===saved.key&&s.activityId===saved.activityId).at(-1)?.id===saved.id;
}
export function resumeExercise(state:LearningRecords,cases:readonly Exercise[],activityId:string,sessionId?:string):{exercise:Exercise;session:AttemptSession;draft:ExerciseDraft}|undefined {
 // Persisted ownership order also supports an explicit workbook merge choice;
 // remote wall clocks must not silently select a different active response.
 const pending=Object.values(state.sessions??{}).filter(s=>s.activityId===activityId&&s.submittedAt===undefined&&(!sessionId||s.id===sessionId)).reverse();
 for(const saved of pending){const exercise=cases.find(e=>matchesSession(saved,e));if(exercise&&isExerciseSessionCurrent(state,saved))return {exercise,session:saved,draft:{response:saved.response,...(saved.confidence===undefined?{}:{confidence:saved.confidence})}};}
}
export function updateExerciseDraft<T extends LearningRecords>(state:T,session:AttemptSession,response:Response,confidence?:number):T {
 if(!isResponse(response)||JSON.stringify(response).length>4000||confidence!==undefined&&(!Number.isFinite(confidence)||confidence<0||confidence>100))throw Error('Invalid exercise draft');
 const saved=state.sessions?.[session.id];
 if(!saved||saved.submittedAt!==undefined||!isExerciseSessionCurrent(state,session))throw Error('Exercise session expired');
 const draft={...saved,response:structuredClone(response)};delete draft.confidence;if(confidence!==undefined)draft.confidence=confidence;
 return {...state,sessions:{...state.sessions,[session.id]:draft}};
}
export function beginExercise<T extends LearningRecords>(state:T,e:Exercise,id:string,now:number,seed:number,activityId?:string):{state:T;session:AttemptSession} {
 if(activityId){const resumed=resumeExercise(state,[e],activityId);if(resumed)return {state,session:resumed.session};}
  const key=exposureKey(e),previous=state.exposures[key];
  const session:AttemptSession={id,key,startedAt:now,exposedBefore:!!previous,seed:seed>>>0,...(activityId?{activityId}:{})};
  const exposure:Exposure={seen:Math.min(1e9,(previous?.seen??0)+1),submitted:previous?.submitted??0,firstAt:previous?.firstAt??now,lastAt:now,hints:previous?.hints??0,revealed:previous?.revealed??false,sessionId:id,imported:previous?.imported??false};
  let sessions=state.sessions;
  if(activityId){sessions={...sessions};if(sessions[id])throw Error('Exercise session identity already exists');
   if(Object.keys(sessions).length>=MAX_EXERCISE_SESSIONS){const completed=Object.values(sessions).filter(s=>s.submittedAt!==undefined).sort((a,b)=>a.startedAt-b.startedAt)[0];if(!completed)throw Error('Unfinished exercise limit reached; export before continuing');delete sessions[completed.id];}
   sessions[id]={...session,schema:1,activityId,exerciseId:e.id,variantId:e.variantId,conceptId:e.conceptId,unitId:e.unitId,version:e.version,kind:e.kind,response:defaultExerciseResponse(e),hints:exposure.hints,revealed:exposure.revealed,source:{kind:'local',origin:id}};
  }
  return {state:{...state,exposures:{...state.exposures,[key]:exposure},...(sessions?{sessions}:{})},session};
}
export function assistExercise<T extends LearningRecords>(state:T,session:AttemptSession,kind:'hint'|'reveal'):T {
  const exposure=state.exposures[session.key];if(!isExerciseSessionCurrent(state,session))return state;
  const hints=kind==='hint'?Math.min(2,exposure.hints+1) as 0|1|2:exposure.hints,revealed=exposure.revealed||kind==='reveal',saved=state.sessions?.[session.id];
  return {...state,exposures:{...state.exposures,[session.key]:{...exposure,hints,revealed}},...(saved?{sessions:{...state.sessions,[session.id]:{...saved,hints,revealed}}}:{})};
}
/** Record every case disclosed by a complete worked-reference export, without opening durable drafts. */
export function revealExerciseReferences<T extends LearningRecords>(state:T,exercises:readonly Exercise[],now:number,createId:()=>string):T {
 if(!Number.isFinite(now)||now<0)throw Error('Invalid exposure time');
 let next=state;
 for(const exercise of exercises){
  const key=exposureKey(exercise),exposure=next.exposures[key];
  if(exposure?.revealed)continue;
  if(exposure){
   next=assistExercise(next,{id:exposure.sessionId,key,startedAt:exposure.firstAt,exposedBefore:false,seed:0},'reveal');
  }else{
   let id=createId();while(next.sessions?.[id])id=createId();
   const opened=beginExercise(next,exercise,id,now,0);
   next=assistExercise(opened.state,opened.session,'reveal');
  }
 }
 return next;
}
export const eligibleIndependent = (a:Attempt) => a.context!=='diagnostic'&&a.role==='assessment'&&a.grade.correct&&a.hints===0&&!a.revealed&&!a.exposedBefore&&a.source.kind==='local';
export function conceptEvidence(state:LearningRecords,conceptId:string,version:number) {
  const local=state.attempts.filter(a=>a.conceptId===conceptId&&a.version===version),distinct=new Set(local.filter(eligibleIndependent).map(a=>a.exerciseId));
  return {independentCases:distinct.size,passed:distinct.size>=2,transferCases:new Set(local.filter(a=>a.context!=='diagnostic'&&a.role==='transfer'&&a.grade.correct&&!a.hints&&!a.revealed&&!a.exposedBefore&&a.source.kind==='local').map(a=>a.exerciseId)).size,suppliedAttempts:local.filter(a=>a.source.kind==='imported').length};
}
export function recordAttempt<T extends LearningRecords>(state:T,e:Exercise,session:AttemptSession,response:Response,now:number,confidence?:number,context?:AttemptContext):{state:T;attempt:Attempt} {
  if(!isResponse(response)||JSON.stringify(response).length>4000||!Number.isFinite(now)||now<session.startedAt||session.key!==exposureKey(e))throw Error('Invalid attempt submission');
  if(confidence!==undefined&&(!Number.isFinite(confidence)||confidence<0||confidence>100))throw Error('Invalid confidence');
  const exposure=state.exposures[session.key];if(!isExerciseSessionCurrent(state,session))throw Error('Exercise session expired');
  const saved=state.sessions?.[session.id];
  if(session.activityId&&(!saved||saved.activityId!==session.activityId||!matchesContent(saved,e)))throw Error('Exercise session expired');
  if(saved?.submittedAt!==undefined){const attempt=state.attempts.find(a=>a.id===saved.attemptId);if(!attempt)throw Error('Completed attempt has been archived');return {state,attempt};}
  const repeated=exposure.submitted>0;
  const attempt:Attempt={id:`${session.id}-${exposure.submitted+1}`,exerciseId:e.id,variantId:e.variantId,conceptId:e.conceptId,unitId:e.unitId,version:e.version,role:e.role,basis:e.basis,seed:saved?.seed??session.seed,startedAt:saved?.startedAt??session.startedAt,submittedAt:now,response,grade:gradeExercise(e,response),hints:Math.max(exposure.hints,saved?.hints??0) as 0|1|2,revealed:exposure.revealed||!!saved?.revealed,exposedBefore:session.exposedBefore||!!saved?.exposedBefore||repeated||exposure.imported||saved?.source.kind==='imported',...(confidence===undefined?{}:{confidence}),...(context?{context}:{}),source:saved?.source??{kind:'local',origin:session.id}};
  let attempts=[...state.attempts,attempt];const archived={...state.archived};
  if(attempts.length>MAX_ATTEMPTS){
    // Preserve the two records establishing each concept check; archive older practice counts.
    const groups=new Map<string,number>(),protectedIds=new Set<string>();
    for(const a of attempts)if(eligibleIndependent(a)){const key=`${a.conceptId}@${a.version}`,count=groups.get(key)??0;if(count<2){protectedIds.add(a.id);groups.set(key,count+1);}}
    let remove=attempts.length-MAX_ATTEMPTS;
    attempts=attempts.filter(a=>{if(remove>0&&!protectedIds.has(a.id)){remove--;const old=archived[a.unitId]??{attempts:0,correct:0,assisted:0};if(a.source.kind==='local')archived[a.unitId]={attempts:old.attempts+1,correct:old.correct+Number(a.grade.correct),assisted:old.assisted+Number(a.hints>0||a.revealed)};return false;}return true;});
    if(remove)throw Error('Evidence history limit reached; export before continuing');
  }
  const completed=saved?{...saved,response:structuredClone(response),submittedAt:now,attemptId:attempt.id}:undefined;
  if(completed){delete completed.confidence;if(confidence!==undefined)completed.confidence=confidence;}
  return {state:{...state,attempts,archived,exposures:{...state.exposures,[session.key]:{...exposure,submitted:exposure.submitted+1}},...(completed?{sessions:{...state.sessions,[session.id]:completed}}:{})},attempt};
}

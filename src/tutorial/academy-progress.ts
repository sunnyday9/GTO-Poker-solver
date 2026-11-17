import { allUnits, courses, type CourseId, unitById } from './academy';
import { emptyLearning, MAX_ATTEMPTS, MAX_EXERCISE_SESSIONS, type Attempt, type LearningRecords } from './learning-records';
import { isResponse } from './exercises';

export const LEGACY_ACADEMY_KEY='riverlab-academy-progress-v1';
export const ACADEMY_KEY='riverlab-academy-progress-v2';
export const ACADEMY_BACKUP_KEY=`${ACADEMY_KEY}-previous`;
export const MAX_WORKBOOK_BYTES=4_000_000;
export type AcademyProgress = LearningRecords & {
 schema:2;curriculumVersion:1;activeCourse:CourseId;positions:Record<CourseId,string>;checkpoints:string[];reviewed:string[];notes:Record<string,string>;
 storageRevision?:number;
 legacy:{checkpoints:string[];reviewed:string[]};noteConflicts:Record<string,string[]>;imports:{id:string;at:number;archived:LearningRecords['archived']}[];
};
export type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type AcademyChange=(next:AcademyProgress|((current:AcademyProgress)=>AcademyProgress))=>void;
export type Recovery={key:string;raw?:string;reason:'invalid'|'future'|'unavailable'};
export type AcademyRead={progress:AcademyProgress;available:boolean;recovery?:Recovery;migrated?:boolean};
export const emptyAcademy=():AcademyProgress=>({schema:2,curriculumVersion:1,activeCourse:'foundations',positions:Object.fromEntries(courses.map(c=>[c.id,c.units[0].id])) as Record<CourseId,string>,checkpoints:[],reviewed:[],notes:{},legacy:{checkpoints:[],reviewed:[]},noteConflicts:{},imports:[],...emptyLearning()});
const obj=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const validUnit=(id:unknown):id is string=>typeof id==='string'&&!!unitById(id);
const ids=(v:unknown)=>Array.isArray(v)&&v.length<=1024&&v.every(validUnit);
const time=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=8.64e15;
const count=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=1e9;
const stable=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9@._:-]{1,180}$/.test(v);
function validateBase(v:unknown):asserts v is Record<string,any>{
 if(!obj(v)||v.curriculumVersion!==1||!courses.some(c=>c.id===v.activeCourse)||!obj(v.positions)||!ids(v.checkpoints)||!ids(v.reviewed)||!obj(v.notes))throw Error('Invalid academy history');
 for(const c of courses)if(!c.units.some(u=>u.id===v.positions[c.id]))throw Error('Unknown unit position');
 for(const [id,note]of Object.entries(v.notes))if(!validUnit(id)||typeof note!=='string'||note.length>10000)throw Error('Invalid notebook');
}
/** Pure migration: legacy flags never manufacture new successful attempts. */
export function migrateAcademyV1(v:unknown):AcademyProgress{
 validateBase(v);if(v.schema!==1)throw Error('Not academy v1');
 const checkpoints=[...new Set<string>(v.checkpoints)],reviewed=[...new Set<string>(v.reviewed)];
 return {...emptyAcademy(),activeCourse:v.activeCourse,positions:{...v.positions},checkpoints,reviewed,notes:{...v.notes},legacy:{checkpoints:[...checkpoints],reviewed:[...reviewed]}};
}
function validAttempt(a:unknown):a is Attempt{
 if(!obj(a)||!stable(a.id)||!stable(a.exerciseId)||!stable(a.variantId)||!stable(a.conceptId)||!validUnit(a.unitId)||!Number.isInteger(a.version)||a.version<1||a.version>1000||!['guided','practice','assessment','transfer'].includes(a.role)||!['rules','analytic','authored-hypothesis','supplied-result'].includes(a.basis)||!Number.isInteger(a.seed)||a.seed<0||a.seed>0xffffffff||!time(a.startedAt)||!time(a.submittedAt)||a.submittedAt<a.startedAt||!isResponse(a.response)||JSON.stringify(a.response).length>4000||!obj(a.grade)||typeof a.grade.correct!=='boolean'||!stable(a.grade.code)||![0,1,2].includes(a.hints)||typeof a.revealed!=='boolean'||typeof a.exposedBefore!=='boolean'||!obj(a.source)||!stable(a.source.origin))return false;
 if(a.confidence!==undefined&&(!Number.isFinite(a.confidence)||a.confidence<0||a.confidence>100))return false;
 if(a.context!==undefined&&!['course','review','diagnostic'].includes(a.context))return false;
 if(a.grade.feedback!==undefined&&(!obj(a.grade.feedback)||!['en','zh-CN'].every(k=>typeof a.grade.feedback[k]==='string'&&a.grade.feedback[k].length<=4000)))return false;
 if(a.grade.fields!==undefined&&(!obj(a.grade.fields)||Object.keys(a.grade.fields).length>16||Object.entries(a.grade.fields).some(([k,v])=>!stable(k)||!stable(v))))return false;
 return a.source.kind==='local'||a.source.kind==='imported'&&time(a.source.importedAt)&&['local','imported'].includes(a.source.originalKind);
}
export function validateAcademy(v:unknown):AcademyProgress{
 validateBase(v);if(v.schema!==2)throw Error('Unsupported academy schema');
 if(!obj(v.legacy)||!ids(v.legacy.checkpoints)||!ids(v.legacy.reviewed)||!obj(v.noteConflicts)||!obj(v.exposures)||!obj(v.viewed)||!obj(v.archived)||!Array.isArray(v.attempts)||v.attempts.length>MAX_ATTEMPTS||!v.attempts.every(validAttempt)||new Set(v.attempts.map((a:Attempt)=>a.id)).size!==v.attempts.length)throw Error('Invalid learning records');
 for(const [id,notes]of Object.entries(v.noteConflicts))if(!validUnit(id)||!Array.isArray(notes)||notes.length>8||notes.some(n=>typeof n!=='string'||n.length>10000))throw Error('Invalid preserved drafts');
 if(Object.keys(v.exposures).length>4096)throw Error('Exposure history limit');
 for(const [key,e]of Object.entries(v.exposures))if(!stable(key)||!obj(e)||!count(e.seen)||!count(e.submitted)||e.seen<1||!time(e.firstAt)||!time(e.lastAt)||e.lastAt<e.firstAt||![0,1,2].includes(e.hints)||typeof e.revealed!=='boolean'||!stable(e.sessionId)||typeof e.imported!=='boolean')throw Error('Invalid exposure');
 for(const [id,when]of Object.entries(v.viewed))if(!validUnit(id)||!time(when))throw Error('Invalid view record');
 for(const [id,a]of Object.entries(v.archived))if(!validUnit(id)||!obj(a)||![a.attempts,a.correct,a.assisted].every(count)||a.correct>a.attempts||a.assisted>a.attempts)throw Error('Invalid archived counts');
 const imports=v.imports??[];
 if(!Array.isArray(imports)||imports.length>32||imports.some(i=>!obj(i)||!stable(i.id)||!time(i.at)||!obj(i.archived)||Object.entries(i.archived).some(([id,a])=>!validUnit(id)||!obj(a)||![a.attempts,a.correct,a.assisted].every(count)||a.correct>a.attempts||a.assisted>a.attempts)))throw Error('Invalid imported history');
 const sessions=v.sessions===undefined?{}:v.sessions;
 if(v.storageRevision!==undefined&&(!Number.isSafeInteger(v.storageRevision)||v.storageRevision<0))throw Error('Invalid storage revision');
 if(!obj(sessions)||Object.keys(sessions).length>MAX_EXERCISE_SESSIONS)throw Error('Invalid exercise sessions');
 for(const [id,s]of Object.entries(sessions))if(!obj(s)||s.schema!==1||s.id!==id||!stable(id)||!stable(s.activityId)||!stable(s.exerciseId)||!stable(s.variantId)||!stable(s.conceptId)||!validUnit(s.unitId)||!Number.isInteger(s.version)||s.version<1||s.version>1000||s.key!==`${s.exerciseId}@${s.version}`||!['numeric','table','choice','cards'].includes(s.kind)||!time(s.startedAt)||!Number.isInteger(s.seed)||s.seed<0||s.seed>0xffffffff||typeof s.exposedBefore!=='boolean'||!isResponse(s.response)||JSON.stringify(s.response).length>4000||![0,1,2].includes(s.hints)||typeof s.revealed!=='boolean'||!obj(s.source)||!stable(s.source.origin)||!(s.source.kind==='local'||s.source.kind==='imported'&&time(s.source.importedAt)&&['local','imported'].includes(s.source.originalKind))||s.confidence!==undefined&&(!Number.isFinite(s.confidence)||s.confidence<0||s.confidence>100)||s.submittedAt!==undefined&&(!time(s.submittedAt)||s.submittedAt<s.startedAt)||s.attemptId!==undefined&&!stable(s.attemptId)||(s.submittedAt===undefined)!==(s.attemptId===undefined))throw Error('Invalid exercise session');
 const result:AcademyProgress={...emptyAcademy(),activeCourse:v.activeCourse,positions:{...v.positions},checkpoints:[...new Set<string>(v.checkpoints)],reviewed:[...new Set<string>(v.reviewed)],notes:{...v.notes},legacy:{checkpoints:[...new Set<string>(v.legacy.checkpoints)],reviewed:[...new Set<string>(v.legacy.reviewed)]},attempts:v.attempts,exposures:{...v.exposures},viewed:{...v.viewed},archived:{...v.archived},noteConflicts:{...v.noteConflicts},imports,sessions:{...sessions}};
 if(v.storageRevision!==undefined)result.storageRevision=v.storageRevision;
 if(new TextEncoder().encode(JSON.stringify(result)).length>MAX_WORKBOOK_BYTES)throw Error('Workbook too large');return result;
}
export function parseAcademy(raw:string):AcademyProgress{
 if(new TextEncoder().encode(raw).length>MAX_WORKBOOK_BYTES)throw Error('Workbook too large');const v=JSON.parse(raw);return v?.schema===1?migrateAcademyV1(v):validateAcademy(v);
}
export function readAcademy(store:Store):AcademyRead{
 let key=ACADEMY_KEY,raw:string|null=null;
 try{
  raw=store.getItem(key);if(raw===null){key=LEGACY_ACADEMY_KEY;raw=store.getItem(key);}if(raw===null)return {progress:emptyAcademy(),available:true};
  return {progress:parseAcademy(raw),available:true,...(key===LEGACY_ACADEMY_KEY?{migrated:true}:{})};
 }catch{
  let future=false;try{const v=JSON.parse(raw??'null');future=v?.schema>2||v?.curriculumVersion>1||obj(v?.sessions)&&Object.values(v.sessions).some(s=>obj(s)&&s.schema>1);}catch{/* raw remains exportable */}
  return {progress:emptyAcademy(),available:false,recovery:{key,...(raw===null?{}:{raw}),reason:raw===null?'unavailable':future?'future':'invalid'}};
 }
}
export function saveAcademy(store:Store,progress:AcademyProgress):boolean{
 try{
  const validated=validateAcademy(progress),current=store.getItem(ACADEMY_KEY),legacy=current===null?store.getItem(LEGACY_ACADEMY_KEY):null;
  // Never silently replace an unreadable record during navigation or typing.
  const durable=current!==null?parseAcademy(current):legacy!==null?parseAcademy(legacy):null;
  if((durable?.storageRevision??0)!==(validated.storageRevision??0))return false;
  const revision=(durable?.storageRevision??0)+1;if(!Number.isSafeInteger(revision))return false;
  const prior=current??legacy;if(prior!==null)store.setItem(ACADEMY_BACKUP_KEY,prior);
  store.setItem(ACADEMY_KEY,JSON.stringify({...validated,storageRevision:revision}));
  // Acknowledge only the successful synchronous write on the caller's current snapshot.
  // Spreading that snapshot carries the revision into its next optimistic save.
  progress.storageRevision=revision;return true;
 }catch{return false;}
}
export function resetAcademy(store:Store):boolean{
 try{store.removeItem(LEGACY_ACADEMY_KEY);store.removeItem(ACADEMY_BACKUP_KEY);store.removeItem(`${ACADEMY_KEY}-unreadable`);store.removeItem(ACADEMY_KEY);return true;}catch{return false;}
}
export function courseCounts(progress:AcademyProgress,id:CourseId){const units=allUnits.filter(u=>u.courseId===id).map(u=>u.id);return {checkpoints:units.filter(id=>progress.checkpoints.includes(id)).length,reviewed:units.filter(id=>progress.reviewed.includes(id)).length};}

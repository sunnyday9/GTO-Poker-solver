import { allUnits, courses } from './academy';
import { worksheetFor } from './worksheets';
import { ACADEMY_BACKUP_KEY, ACADEMY_KEY, LEGACY_ACADEMY_KEY, MAX_WORKBOOK_BYTES, parseAcademy, validateAcademy, type AcademyProgress, type Store } from './academy-progress';
import { gradeExercise } from './exercises';
import { exerciseById } from './pilot-exercises';
import type { Attempt, DurableExerciseSession, Provenance } from './learning-records';

export function exportWorkbook(progress:AcademyProgress,now:number){return JSON.stringify({format:'riverlab-academy-workbook',version:2,exportedAt:new Date(now).toISOString(),progress:validateAcademy(progress)},null,2);}
export function parseWorkbook(raw:string):AcademyProgress {
 if(new TextEncoder().encode(raw).length>MAX_WORKBOOK_BYTES)throw Error('Workbook exceeds 4 MB / 学习记录超过 4 MB');const value=JSON.parse(raw);
 if(value?.format!==undefined){if(value.format!=='riverlab-academy-workbook'||value.version!==2)throw Error('Unsupported workbook version / 不支持的学习记录版本');return validateAcademy(value.progress);}
 return parseAcademy(raw);
}
const hash=(value:string)=>{let n=2166136261;for(const c of value)n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0).toString(16);};
const semantic=(a:Attempt)=>JSON.stringify({...a,source:undefined,grade:undefined});
const importedSource=(source:Provenance,now:number):Provenance=>({kind:'imported',origin:source.origin,importedAt:source.kind==='imported'?source.importedAt:now,originalKind:source.kind==='imported'?source.originalKind:'local'});
const sessionSemantic=(s:DurableExerciseSession)=>JSON.stringify({...s,id:undefined,source:undefined,attemptId:undefined,exposedBefore:true});
export type WorkbookPreview={state:AcademyProgress;noteAdditions:number;noteCollisions:string[];draftAdditions:number;draftCollisions:string[];attemptAdditions:number;unsupported:number;sourceId:string};
export function previewWorkbook(current:AcademyProgress,incoming:AcademyProgress,now:number,replaceNotes=false,replaceDrafts=false):WorkbookPreview {
 validateAcademy(current);validateAcademy(incoming);
 const sourceId=`workbook-${hash(JSON.stringify(incoming))}`,state=structuredClone(current),collisions:string[]=[];let noteAdditions=0,attemptAdditions=0,unsupported=0;
 if(!Object.keys(current.notes).length&&!current.attempts.length&&!current.checkpoints.length&&!Object.keys(current.viewed).length){state.positions={...incoming.positions};state.activeCourse=incoming.activeCourse;}
 for(const [id,note]of Object.entries(incoming.notes)){
  if(state.notes[id]===undefined){state.notes[id]=note;noteAdditions++;if(incoming.reviewed.includes(id))state.reviewed.push(id);}
  else if(state.notes[id]!==note){collisions.push(id);const preserved=replaceNotes?state.notes[id]:note;state.noteConflicts[id]=[...new Set([...(state.noteConflicts[id]??[]),preserved])];if(replaceNotes){state.notes[id]=note;state.reviewed=state.reviewed.filter(k=>k!==id);if(incoming.reviewed.includes(id))state.reviewed.push(id);}}
 }
 for(const [id,notes]of Object.entries(incoming.noteConflicts))state.noteConflicts[id]=[...new Set([...(state.noteConflicts[id]??[]),...notes])];
 state.checkpoints=[...new Set([...state.checkpoints,...incoming.checkpoints])];
 state.legacy={checkpoints:[...new Set([...state.legacy.checkpoints,...incoming.checkpoints,...incoming.legacy.checkpoints])],reviewed:[...new Set([...state.legacy.reviewed,...incoming.reviewed,...incoming.legacy.reviewed])]};
 const attemptIds=new Map<string,string>();
 for(const original of incoming.attempts){
  const existing=state.attempts.find(a=>a.id===original.id);if(existing&&semantic(existing)===semantic(original)){attemptIds.set(original.id,existing.id);continue;}
  const e=exerciseById(original.exerciseId),supported=e&&e.version===original.version&&e.variantId===original.variantId&&e.unitId===original.unitId&&e.conceptId===original.conceptId&&e.role===original.role&&e.basis===original.basis;
  if(!supported)unsupported++;
  const id=existing?`${original.id.slice(0,120)}-restored-${hash(semantic(original))}`:original.id;
  const collision=state.attempts.find(a=>a.id===id);if(collision){if(semantic({...collision,id:original.id})===semantic(original)){attemptIds.set(original.id,id);continue;}throw Error('Conflicting attempt identity / 作答身份冲突');}
  state.attempts.push({...original,id,grade:supported?gradeExercise(e,original.response):original.grade,source:importedSource(original.source,now)});attemptIds.set(original.id,id);attemptAdditions++;
 }
 const restored:Record<string,DurableExerciseSession>={},sessionIds=new Map<string,string>(),draftCollisions=new Set<string>();let draftAdditions=0;
 for(const original of Object.values(incoming.sessions??{})){
  const same=Object.values(state.sessions??{}).find(s=>s.source.kind==='imported'&&s.source.origin===original.source.origin&&sessionSemantic(s)===sessionSemantic(original));
  const baseId=`${original.source.origin.slice(0,100)}-imported-${hash(sessionSemantic(original))}`;let id=same?.id??baseId;
  // A previously imported copy can have since been edited or submitted. Retain it
  // and allocate a new supplied identity rather than rejecting the older backup.
  if(!same)for(let suffix=2;state.sessions?.[id]||restored[id];suffix++)id=`${baseId}-${suffix}`;
  sessionIds.set(original.id,id);
  if(!same){restored[id]={...original,id,exposedBefore:true,source:importedSource(original.source,now),...(original.attemptId?{attemptId:attemptIds.get(original.attemptId)??original.attemptId}:{})};
   if(original.submittedAt===undefined)draftAdditions++;
  }
  else restored[id]=same;
  if(original.submittedAt===undefined&&Object.values(current.sessions??{}).some(s=>s.activityId===original.activityId&&s.submittedAt===undefined&&sessionSemantic(s)!==sessionSemantic(original)))draftCollisions.add(original.activityId);
 }
 // Keep existing active ownership unless the learner explicitly chooses the imported draft.
 const retained={...state.sessions},history={...restored},selected:Record<string,DurableExerciseSession>={};
 if(replaceDrafts)for(const [id,session]of Object.entries(restored))if(session.submittedAt===undefined){selected[id]=session;delete retained[id];delete history[id];}
 state.sessions={...history,...retained,...selected};
 for(const [key,e]of Object.entries(incoming.exposures)){const old=state.exposures[key],sessionId=sessionIds.get(e.sessionId)??e.sessionId;state.exposures[key]=old?{...old,seen:Math.max(old.seen,e.seen),submitted:Math.max(old.submitted,e.submitted),firstAt:Math.min(old.firstAt,e.firstAt),lastAt:Math.max(old.lastAt,e.lastAt),hints:Math.max(old.hints,e.hints) as 0|1|2,revealed:old.revealed||e.revealed,sessionId:replaceDrafts?sessionId:old.sessionId,imported:true}:{...e,sessionId,imported:true};}
 for(const session of Object.values(restored))if(!state.exposures[session.key])state.exposures[session.key]={seen:1,submitted:session.submittedAt===undefined?0:1,firstAt:session.startedAt,lastAt:session.submittedAt??session.startedAt,hints:session.hints,revealed:session.revealed,sessionId:session.id,imported:true};
 // Imported attempts also establish exposure even when an old export omitted that map entry.
 for(const a of incoming.attempts){const key=`${a.exerciseId}@${a.version}`;if(!state.exposures[key])state.exposures[key]={seen:1,submitted:1,firstAt:a.startedAt,lastAt:a.submittedAt,hints:a.hints,revealed:a.revealed,sessionId:a.id,imported:true};}
 for(const [id,time]of Object.entries(incoming.viewed))state.viewed[id]=Math.max(state.viewed[id]??0,time);
 // Supplied archived summaries stay outside local measurement denominators.
 for(const entry of [...incoming.imports,...(Object.keys(incoming.archived).length?[{id:`archive-${hash(JSON.stringify(incoming.archived))}`,at:now,archived:incoming.archived}]:[])])if(!state.imports.some(i=>i.id===entry.id))state.imports.push(entry);
 return {state:validateAcademy(state),noteAdditions,noteCollisions:collisions,draftAdditions,draftCollisions:[...draftCollisions],attemptAdditions,unsupported,sourceId};
}
/** Commit only the concrete preview; a failed atomic setItem leaves current bytes intact. */
export function commitWorkbook(store:Store,preview:WorkbookPreview,expectedRaw:string|null):boolean{
 try{const validated=validateAcademy(preview.state),prior=store.getItem(ACADEMY_KEY)??store.getItem(LEGACY_ACADEMY_KEY);
  if(prior!==expectedRaw)return false;
  let revision=0,valid=true;if(prior!==null){try{revision=parseAcademy(prior).storageRevision??0;}catch{valid=false;}}
  if(valid&&revision!==(validated.storageRevision??0))return false;
  revision++;if(!Number.isSafeInteger(revision))return false;
  if(prior!==null)store.setItem(valid?ACADEMY_BACKUP_KEY:`${ACADEMY_KEY}-unreadable`,prior);
  store.setItem(ACADEMY_KEY,JSON.stringify({...validated,storageRevision:revision}));preview.state.storageRevision=revision;return true;
 }catch{return false;}
}
export function readableWorkbook(progress:AcademyProgress,locale:'en'|'zh-CN'):string{
 const t=(en:string,zh:string)=>locale==='en'?en:zh;
 // Text output has no executable HTML. Escape Markdown syntax and HTML in learner data.
 const safe=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/([\\`*_{}\[\]#|])/g,'\\$1');
 const lines=[`# ${t('Riverlab local learning workbook','Riverlab 本地学习学习记录')}`,t('Self-review and imported history are supplied records, not new independent measurements.','自评与导入历史属于已知记录，不是新的独立测量。'),''];
 for(const course of courses){lines.push(`## ${course.code} · ${course.title[locale]}`);for(const unit of allUnits.filter(u=>u.courseId===course.id)){
  const pack=worksheetFor(unit.id)!,attempts=progress.attempts.filter(a=>a.unitId===unit.id),drafts=Object.values(progress.sessions??{}).filter(s=>s.unitId===unit.id&&s.submittedAt===undefined);if(!progress.notes[unit.id]&&!attempts.length&&!drafts.length&&!progress.checkpoints.includes(unit.id)&&!progress.viewed[unit.id])continue;
  lines.push(`### ${unit.id} · ${unit.title[locale]}`,`**${t('Task','作业')}**: ${pack.required[locale]}`,`**${t('Rubric','自评标准')}**: ${pack.rubric[locale]}`,`**${t('Learner note','学习笔记')}**`,safe(progress.notes[unit.id]??''),`**${t('Self-reviewed','自评')}**: ${progress.reviewed.includes(unit.id)}; ${t('legacy/fixed checkpoint','历史／固定题检查')}: ${progress.checkpoints.includes(unit.id)}`);
  lines.push('**'+t('Supplied inputs','题目条件')+'**: '+pack.inputs.map(value=>value[locale]).join(' '),'**'+t('Answer reference','答案参考')+'**: '+pack.satisfactory[locale],'**'+t('Optional extension','可选拓展')+'**: '+pack.extension[locale]);
  for(const note of progress.noteConflicts[unit.id]??[])lines.push(`**${t('Preserved alternative draft','保留的其他草稿')}**`,safe(note));
  for(const draft of drafts){const exercise=exerciseById(draft.exerciseId),compatible=exercise?.version===draft.version&&exercise.variantId===draft.variantId&&exercise.kind===draft.kind;lines.push(`**${t('Unfinished exercise response','未完成的练习回答')}**: ${safe(draft.exerciseId)}@${draft.version}`,compatible?safe(exercise.prompt[locale]):t('Unavailable content version; original draft retained. Open a current case in this module to continue.','题目版本不可用，保留原草稿。请在本单元打开当前版本的题目继续。'),`${t('Response','回答')}: ${safe(JSON.stringify(draft.response))}`,`${t('Session and provenance','作答记录与来源')}: ${safe(JSON.stringify({id:draft.id,activityId:draft.activityId,startedAt:draft.startedAt,seed:draft.seed,confidence:draft.confidence,hints:draft.hints,revealed:draft.revealed,source:draft.source}))}`);}
  for(const a of attempts){const found=exerciseById(a.exerciseId),exercise=found?.version===a.version?found:undefined;lines.push(`- ${a.exerciseId}@${a.version} · ${a.role} · ${a.basis} · ${a.source.kind}`,`  ${t('Prompt','题目')}: ${safe(exercise?.prompt[locale]??t('Unavailable content version; original record retained.','题目版本不可用，保留原记录。'))}`,`  ${t('Response','回答')}: ${safe(JSON.stringify(a.response))}`,`  ${t('Correct','正确')}: ${a.grade.correct}; hints=${a.hints}; revealed=${a.revealed}; exposedBefore=${a.exposedBefore}`,`  ${t('Provenance','来源')}: ${safe(JSON.stringify(a.source))}`);}
  lines.push('');
 }}return lines.join('\n\n');
}

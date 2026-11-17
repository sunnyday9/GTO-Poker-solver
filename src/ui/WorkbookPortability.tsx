import { useRef, useState } from 'react';
import { ACADEMY_BACKUP_KEY, ACADEMY_KEY, LEGACY_ACADEMY_KEY, MAX_WORKBOOK_BYTES, type AcademyProgress, type Recovery } from '../tutorial/academy-progress';
import { commitWorkbook, exportWorkbook, parseWorkbook, previewWorkbook, readableWorkbook, type WorkbookPreview } from '../tutorial/workbook';
import { useLocale } from './i18n';

export function downloadText(value:string,name:string,type='application/json'){
 const url=URL.createObjectURL(new Blob([value],{type})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function WorkbookPortability({progress,recovery,onRestored}:{progress:AcademyProgress;recovery?:Recovery;onRestored:(progress:AcademyProgress)=>void}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,fileRef=useRef<HTMLInputElement>(null);
 const [incoming,setIncoming]=useState<AcademyProgress|null>(null),[preview,setPreview]=useState<WorkbookPreview|null>(null),[replace,setReplace]=useState(false),[replaceDrafts,setReplaceDrafts]=useState(false),[base,setBase]=useState(''),[rawBase,setRawBase]=useState<string|null>(null),[error,setError]=useState(''),[success,setSuccess]=useState(false);
 function prepare(value:AcademyProgress,replaceNotes=false,useIncomingDrafts=false){
  const result=previewWorkbook(progress,value,Date.now(),replaceNotes,useIncomingDrafts);setIncoming(value);setPreview(result);setReplace(replaceNotes);setReplaceDrafts(useIncomingDrafts);setBase(JSON.stringify(progress));setRawBase(localStorage.getItem(ACADEMY_KEY)??localStorage.getItem(LEGACY_ACADEMY_KEY));setSuccess(false);setError('');
 }
 async function load(file:File|undefined){
  if(!file)return;try{if(!file.name.toLowerCase().endsWith('.json'))throw Error(t('Choose an academy .json workbook.','请选择课程 .json 学习记录。'));if(file.size>MAX_WORKBOOK_BYTES)throw Error(t('Workbook exceeds 4 MB.','学习记录超过 4 MB。'));prepare(parseWorkbook(await file.text()));}catch(e){setError(e instanceof Error?e.message:String(e));setPreview(null);setIncoming(null);}finally{if(fileRef.current)fileRef.current.value='';}
 }
 function previous(){try{const raw=localStorage.getItem(ACADEMY_BACKUP_KEY);if(!raw)throw Error(t('No previous saved copy is available.','没有可用的上次保存副本。'));prepare(parseWorkbook(raw));}catch(e){setError(e instanceof Error?e.message:String(e));}}
 function commit(){
  if(!preview||!incoming)return;
  if(JSON.stringify(progress)!==base){setError(t('The current workbook changed. Refresh the preview before restoring.','当前学习记录刚被修改，请重新预览合并结果后再恢复。'));return;}
  if(!commitWorkbook(localStorage,preview,rawBase)){setError(t('Restore was not committed. Storage may be full or changed elsewhere. Existing bytes remain intact. Export this work, reload the current workbook, then preview again.','未能恢复：存储空间可能已满，或其他窗口刚修改了记录。原有数据仍然保留，请先导出当前内容，再刷新页面载入最新记录并重新预览。'));return;}
  onRestored(preview.state);setIncoming(null);setPreview(null);setSuccess(true);setError('');
 }
 return <details className="academy-portability" open={!!recovery||!!preview||!!error||success}>
  <summary>{t('Workbook backup, restore & readable report','备份、恢复与导出学习记录')}</summary>
  <p>{t('Academy only. Imported attempts remain supplied history. Conflicting drafts are preserved. Hand-library and primer records are separate.','这里只处理课程学习记录。导入的作答仍标记为历史记录；遇到不同版本的笔记，会保留两份。牌谱库和入门导读的进度另行保存。')}</p>
  {recovery&&<div role="status" className="tutorial-feedback"><strong>{t('Stored progress needs recovery','已存进度需要恢复')}</strong><p>{recovery.reason==='future'?t('This record uses a newer version. Routine actions will not overwrite it.','该记录使用较新版本，普通操作不会覆盖它。'):t('The stored record could not be read. Keep its original bytes before replacing it.','无法读取已存记录，替换前请保留原始数据。')}</p>{recovery.raw!==undefined&&<button className="secondary" onClick={()=>downloadText(recovery.raw!,'riverlab-academy-recovery.txt','text/plain')}>{t('Download stored bytes','下载原始存储数据')}</button>}</div>}
  <div className="exercise-actions">
   <button className="secondary" onClick={()=>downloadText(exportWorkbook(progress,Date.now()),'riverlab-course-workbook.json')}>{t('Download JSON backup','下载 JSON 备份')}</button>
   <button className="secondary" onClick={()=>downloadText(readableWorkbook(progress,locale),'riverlab-course-workbook.md','text/markdown')}>{t('Download readable workbook','导出文字版学习记录')}</button>
   <button className="secondary" onClick={()=>fileRef.current?.click()}>{t('Restore workbook','恢复学习记录')}</button>
   <button className="secondary" onClick={previous}>{t('Preview previous saved copy','预览上次保存副本')}</button>
  </div>
  <input className="sr-only" tabIndex={-1} ref={fileRef} aria-label={t('Choose academy workbook JSON','选择课程学习记录 JSON')} type="file" accept=".json,application/json" onChange={e=>{void load(e.target.files?.[0]);}}/>
  {error&&<p role="alert">{t('Import/recovery issue: ','导入／恢复问题：')}{error}</p>}
  {success&&<p role="status">{t('Workbook restored. Imported history is not a new independent pass.','学习记录已恢复。导入的历史作答不会计入本次独立测验成绩。')}</p>}
  {preview&&incoming&&<section className="workbook-import-preview" aria-label={t('Workbook restore preview','学习记录恢复预览')}>
   <h3>{t('Review the merge before restoring','恢复前检查合并内容')}</h3>
   <ul><li>{preview.noteAdditions} {t('new notes','条新笔记')}</li><li>{preview.noteCollisions.length} {t('conflicting notes; both drafts preserved','条笔记冲突，两份草稿均保留')}</li><li>{preview.attemptAdditions} {t('supplied attempts to add','条待导入的历史作答')}</li><li>{preview.unsupported} {t('unsupported case/version records retained as supplied history','条无法匹配当前题目版本的记录，将作为历史记录保留')}</li></ul>
   <p>{preview.draftAdditions} {t('unfinished exercise responses to restore as imported practice','份未完成的练习回答，将作为导入练习恢复')} · {preview.draftCollisions.length} {t('activities with conflicting exercise drafts; both responses retained','项学习活动存在练习草稿冲突，两份回答均保留')}</p>
   {preview.draftCollisions.length>0&&<label><input type="checkbox" checked={replaceDrafts} onChange={e=>{try{prepare(incoming,replace,e.target.checked);}catch(err){setError(String(err));}}}/>{t('Resume incoming conflicting exercise drafts; preserve current responses in the workbook.','继续导入的冲突练习草稿；当前回答仍保留在学习记录中。')}</label>}
   {preview.noteCollisions.length>0&&<><p>{preview.noteCollisions.join(', ')}</p><label><input type="checkbox" checked={replace} onChange={e=>{try{prepare(incoming,e.target.checked,replaceDrafts);}catch(err){setError(String(err));}}}/>{t('Use incoming conflicting notes as active drafts; preserve current drafts as alternatives.','将导入冲突笔记用作当前草稿，现有草稿仍作为其他版本保留。')}</label></>}
   <div className="exercise-actions"><button className="primary" onClick={commit}>{recovery?t('Replace unreadable record with this preview','用此预览替换不可读记录'):t('Confirm workbook restore','确认恢复学习记录')}</button><button className="secondary" onClick={()=>{setIncoming(null);setPreview(null);setError('');}}>{t('Cancel restore','取消恢复')}</button><button className="secondary" onClick={()=>{try{prepare(incoming,replace,replaceDrafts);}catch(err){setError(String(err));}}}>{t('Refresh merge preview','刷新合并预览')}</button></div>
  </section>}
 </details>;
}

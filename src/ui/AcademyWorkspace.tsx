import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, Flag, GraduationCap, Microscope, Sigma } from 'lucide-react';
import { useLocale } from './i18n';
import { TutorialWorkspace as PrimerWorkspace, PotOddsLab, ComboLab, FrequencyLab } from './TutorialWorkspace';
import { LessonPicture } from './TutorialIllustrations';
import { courses, sources, type Course, type CourseId, type Unit } from '../tutorial/academy';
import { text, type Text } from '../tutorial/course';
import { emptyAcademy, readAcademy, resetAcademy, saveAcademy, type AcademyProgress, type AcademyRead, type AcademyChange } from '../tutorial/academy-progress';
import './academy.css';
import { CaseStudyVisual } from './CardWorkbench';
import { FoundationsAnimation } from './FoundationsAnimation';
import { CourseModelAnimation } from './CourseModelAnimation';
import { GlossaryProvider, GlossaryReferenceButton, GlossaryText, LessonTerms } from './LearningGlossary';
import { LessonExplanation } from './LessonExplanation';
import { SuppliedWorkbook } from './SuppliedWorkbook';
import { BeginnerPath } from './BeginnerPath';
import { PilotPrediction } from './PilotPrediction';
import { PreflopWorkshop } from './PreflopWorkshop';
import { ReadAloud } from './ReadAloud';
import { clarityFor } from '../tutorial/clarity';
import { AppliedWorkshop } from './AppliedWorkshop';
import { appliedWorkshops } from '../tutorial/applied-workshops';
import type { ExerciseRole } from '../tutorial/exercises';
import { worksheetFor } from '../tutorial/worksheets';
import { ExercisePractice } from './ExercisePractice';
import { exercisesForUnit } from '../tutorial/pilot-exercises';
import { learningCourseProgress, learningModuleProgress } from '../tutorial/evidence-progress';
import { WorkbookPortability, downloadText } from './WorkbookPortability';
import { exportWorkbook as serializeWorkbook } from '../tutorial/workbook';

import { PrimaryBeginnerRoute } from './PrimaryBeginnerRoute';
import { readPresentation,savePresentation,type LessonPresentation } from '../tutorial/lesson-presentation';
import type { PracticeLessonRequest } from '../practice/coaching';
type AcademyProps={onReview:()=>void;active?:boolean;practiceLesson?:(PracticeLessonRequest&{sequence:number});onReturnToPractice?:()=>void};

const ReviewView=lazy(()=>import('./LearningSupport').then(m=>({default:m.ReviewView})));
const DiagnosticView=lazy(()=>import('./LearningSupport').then(m=>({default:m.DiagnosticView})));
const MeasuresView=lazy(()=>import('./LearningSupport').then(m=>({default:m.MeasuresView})));
const icons = { foundations: GraduationCap, mathematics: Sigma, tournament: Flag, 'solver-study': Microscope };
function useCopy() {
  const { locale } = useLocale();
  return { l: (value: Text) => value[locale], t: (en: string, zh: string) => locale === 'en' ? en : zh };
}
type Actions = { pass: (id: string) => void; note: (id: string, value: string) => void; review: (id: string) => void; change:AcademyChange };
function independentEvidence(progress:AcademyProgress,id:string){return learningModuleProgress(progress,id).evidence;}
function checkLabel(progress:AcademyProgress,id:string,t:(en:string,zh:string)=>string){
 const evidence=independentEvidence(progress,id);
 if(evidence)return evidence.passed?t('Independent concept check passed','独立测验已通过'):t('Independent cases','独立测验题')+' '+evidence.independentCases+'/2';
 return progress.checkpoints.includes(id)?t('Fixed checkpoint recorded','已完成基础检查题'):t('Fixed checkpoint pending','基础检查题尚未完成');
}

function Assessment({ unit, progress, actions, practiceRoute }: { unit: Unit; progress: AcademyProgress; actions: Actions;practiceRoute:{role:ExerciseRole;generation:number} }) {
  const { l, t } = useCopy();
  const [answer, setAnswer] = useState<number | undefined>(progress.checkpoints.includes(unit.id) ? 1 : undefined);
  const [checked, setChecked] = useState(progress.checkpoints.includes(unit.id));
  const [criteria, setCriteria] = useState([false, false, false].map(() => progress.reviewed.includes(unit.id)));
  const [solution, setSolution] = useState(false);
  const order = [1, 2, 3].slice(unit.week % 3).concat([1, 2, 3].slice(0, unit.week % 3));
  const passed = checked && answer === 1, draft = progress.notes[unit.id] ?? '', pack=worksheetFor(unit.id)!;
  return <div className="academy-assessment">
    <p className="academy-fine-print">{progress.viewed[unit.id]?t('Viewed content','已浏览'):t('Content view not recorded','尚未浏览')} · {progress.legacy.checkpoints.includes(unit.id)?t('Legacy checkpoint retained','已保留旧版检查记录'):t('No legacy checkpoint','暂无旧版检查记录')} · {progress.legacy.reviewed.includes(unit.id)?t('Historical self-review retained','历史自评已保留'):t('Self-review is separate from independent evidence','作业自评与独立测验分别记录')}</p>
    {exercisesForUnit(unit.id).length?<div id="academy-concept-practice" tabIndex={-1}><ExercisePractice key={practiceRoute.generation} initialRole={practiceRoute.role} unitId={unit.id} progress={progress} onChange={actions.change}/></div>:<section className="academy-section"><p className="eyebrow">{t('FIXED CHECKPOINT · RECOGNITION PRACTICE', '固定题检查 · 识别练习')}</p><h3>{l(unit.quiz[0])}</h3>
      <form onSubmit={event => { event.preventDefault(); if (answer === undefined) return; setChecked(true); if (answer === 1) actions.pass(unit.id); }}>
        <fieldset><legend className="sr-only">{l(unit.quiz[0])}</legend>{order.map(index => <label key={index} className={`academy-answer ${answer === index ? 'is-selected' : ''}`}><input type="radio" name={`checkpoint-${unit.id}`} checked={answer === index} disabled={passed} onChange={() => { setAnswer(index); setChecked(false); }}/>{l(unit.quiz[index])}</label>)}</fieldset>
        {checked && <div role="status" className={`tutorial-feedback ${passed ? 'is-correct' : ''}`}><strong>{passed ? t('Checkpoint passed', '概念测验已通过') : t('Try again. Revisit the assumptions and worked solution.', '再试一次，请复查假设与示例解析。')}</strong><p>{<GlossaryText value={unit.solution}/>}</p></div>}
        {passed ? <button type="button" className="secondary" onClick={() => { setAnswer(undefined); setChecked(false); }}>{t('Practice checkpoint again', '再次练习概念检查')}</button> : <button className="primary" disabled={answer === undefined}>{t('Check answer', '检查答案')}<Check size={16} aria-hidden="true"/></button>}
      </form>
      <p className="academy-fine-print">{t('This fixed recognition question does not establish independent or unseen transfer evidence.','这道固定识别题不建立独立或新情境应用证据。')}</p>
    </section>}
    <SuppliedWorkbook unit={unit} progress={progress} onChange={actions.change}/>
    <section className="academy-section"><p className="eyebrow">{unit.kind === 'midterm' ? t('MIDTERM SUBMISSION', '阶段综合练习') : unit.kind === 'capstone' ? t('CAPSTONE PORTFOLIO', '结课项目') : t('MODULE WORKBOOK', '单元学习记录')}</p><h3>{t('Show your reasoning', '写下你的解题思路')}</h3><p><GlossaryText value={pack.required}/></p>
      <div className="academy-rubric"><h4>{t('Task-specific review standard', '本题检查要点')}</h4><p><GlossaryText value={pack.rubric}/></p></div>
      <label className="academy-notebook-label">{t('Your calculation, explanation and corrections', '计算过程、理由与修改')}<textarea maxLength={10000} value={draft} onChange={event => actions.note(unit.id, event.target.value)} placeholder={t('Record assumptions, steps, answers and what you corrected. You can describe a separate paper diagram here.', '记录假设、步骤、答案和修正，也可在此描述另绘的纸上图表。')}/></label>
      <small>{draft.length} / 10000 · {t('At least 40 characters before recording a written-work review.', '写满 40 个字符后可以保存自评。字数只用于确认你已填写，不代表答案质量。')}</small>
      <fieldset className="academy-review-checks"><legend>{t('Compare your work with the rubric', '对照标准检查你的答案')}</legend>{[t('I checked the task-specific standard above.', '我已对照上方要点检查答案。'), t('My reasoning includes calculations or concrete supporting evidence.', '我写出了计算过程，或说明了支持结论的具体依据。'), t('I stated assumptions, limitations and a correction or follow-up question.', '我说明了使用的假设、适用范围，以及需要修改或继续思考的地方。')].map((label, i) => <label key={i}><input type="checkbox" checked={criteria[i]} onChange={() => setCriteria(previous => previous.map((value, index) => index === i ? !value : value))}/>{label}</label>)}</fieldset>
      <button className="secondary" disabled={draft.trim().length < 40 || !criteria.every(Boolean)} onClick={() => actions.review(unit.id)}>{t('Record self-review', '保存自评')}</button>
      {progress.reviewed.includes(unit.id) && <p className="academy-self-reviewed" role="status"><Check size={16} aria-hidden="true"/>{t('Written work marked self-reviewed. Editing the text requires reviewing it again.', '书面作业已标记自评，修改文字后需再次确认。')}</p>}
      {(progress.noteConflicts[unit.id]??[]).map((note,i)=><details key={i}><summary>{t('Preserved alternative draft','保留的其他草稿')} {i+1}</summary><pre className="workbook-preserved-note">{note}</pre></details>)}
      <p className="academy-fine-print">{t('The app checks the concept answer and tracks your self-review. It does not automatically grade the quality of written work or certify playing strength.', '系统会核对客观题答案并保存你的自评。文字说明仍需你自行检查，系统不会据此评定牌技。')}</p>
      <button className="plain-button" onClick={() => setSolution(value => !value)} aria-expanded={solution}>{t('Worked-example answer reference', '查看示例答案')}</button>{solution && <p className="academy-rubric">{<GlossaryText value={unit.solution}/>}</p>}
    </section>
  </div>;
}

function Classroom({ course, unit, progress, actions, onUnit, active,compact,fromPractice,presentation,onPresentation }: { course: Course; unit: Unit; progress: AcademyProgress; actions: Actions; onUnit: (id: string) => void; active: boolean;compact:boolean;fromPractice?:boolean;presentation:LessonPresentation;onPresentation:(value:LessonPresentation)=>void }) {
  const { l, t } = useCopy(), [tab, setTab] = useState<'lesson' | 'workshop' | 'assessment'>(fromPractice?'assessment':'lesson');
  const [demonstrationOpen,setDemonstrationOpen]=useState(false);
  const [practiceRoute,setPracticeRoute]=useState<{role:ExerciseRole;generation:number}>({role:'guided',generation:0});
  function goStage(stage: typeof tab) { setTab(stage); requestAnimationFrame(() => document.getElementById(`stage-tab-${stage}`)?.focus()); }
  const next = course.units[unit.week], evidence=independentEvidence(progress,unit.id), complete = (evidence?evidence.passed:progress.checkpoints.includes(unit.id)) && progress.reviewed.includes(unit.id);
  const primary=course.id==='foundations'&&presentation.mode==='beginner'&&!fromPractice;
  const route=presentation.routes[unit.id]??{step:0,choice:null,checked:false};
  const tabs = [{ id: 'lesson', label: t('1. Learn', '1. 学习') }, { id: 'workshop', label: t('2. Work an example', '2. 跟着示例做') }, { id: 'assessment', label: t('3. Submit & review', '3. 练习与自评') }] as const;
  return <div className="academy-classroom"><nav className="academy-week-nav" aria-label={t('Course modules', '课程单元')}><label className="academy-mobile-week">{t('Choose module', '选择单元')}<select value={unit.id} onChange={event => onUnit(event.target.value)}>{course.units.map(item => <option value={item.id} key={item.id}>{item.week}. {l(item.title)}</option>)}</select></label><ol>{course.units.map(item => <li key={item.id}><button onClick={() => onUnit(item.id)} aria-current={unit.id === item.id ? 'step' : undefined}><span>{String(item.week).padStart(2, '0')}</span><div><strong>{l(item.title)}</strong><small>{item.kind === 'midterm' ? t('Midterm', '期中') : item.kind === 'capstone' ? t('Capstone', '结课项目') : t('Lesson & practice', '讲解与练习')}{learningModuleProgress(progress,item.id).independentPassed ? ` · ${t('independent check passed', '独立测验已通过')}` : ''}{progress.checkpoints.includes(item.id) ? ` · ${t('historical fixed check', '历史基础题记录')}` : ''}{progress.reviewed.includes(item.id) ? ` · ${t('self-reviewed', '已自评')}` : ''}</small></div></button></li>)}</ol></nav>
    <article className="academy-unit"><header><p className="eyebrow">{course.code} · {t('MODULE', '单元')} {unit.week} / 16 · {t('Self-paced', '自主学习')}</p><h2 tabIndex={-1}>{l(unit.title)}</h2><p className="academy-unit-goal">{l(unit.goal)}</p></header>
      {course.id==='foundations'&&<label>{t('Course view','课程呈现')}<select value={presentation.mode} onChange={event=>onPresentation({...presentation,mode:event.target.value as LessonPresentation['mode']})}><option value="beginner">{t('Beginner steps','新手逐步学习')}</option><option value="full">{t('Full lesson view','完整课程')}</option></select></label>}
      {primary?<PrimaryBeginnerRoute unit={unit} progress={progress} onChange={actions.change} active={active} route={route} onRoute={value=>onPresentation({...presentation,routes:{...presentation.routes,[unit.id]:value}})}/>:<>
      {compact&&<nav className="support-actions" aria-label={t('Short lesson routes','快速学习入口')}><button className="secondary" onClick={()=>{setTab('lesson');const core=document.querySelector<HTMLElement>('.lesson-clarity');core?.setAttribute('tabindex','-1');core?.focus();core?.scrollIntoView({block:'start'});}}>{t('Core explanation','核心内容')}</button><button className="primary" onClick={()=>{setTab('assessment');requestAnimationFrame(()=>{document.getElementById('academy-concept-practice')?.focus();document.getElementById('academy-concept-practice')?.scrollIntoView({block:'start'});});}}>{t('Practice now','开始练习')}</button><button className="secondary" onClick={()=>{const el=document.getElementById('academy-demonstration');const details=el?.closest('details');if(details)details.open=true;el?.focus();el?.scrollIntoView({block:'start'});}}>{t('Manual extension','查看演示')}</button></nav>}
      {course.id==='foundations'&&(compact?<details className="compact-reference"><summary>{t('Beginner support and ranking reference','新手引导与牌型表')}</summary><BeginnerPath unit={unit} onPractice={role=>{setPracticeRoute(previous=>({role,generation:previous.generation+1}));setTab('assessment');requestAnimationFrame(()=>{document.getElementById('academy-concept-practice')?.focus();document.getElementById('academy-concept-practice')?.scrollIntoView({block:'start'});});}} onDemonstration={()=>{const el=document.getElementById('academy-demonstration');const details=el?.closest('details');if(details)details.open=true;document.getElementById('academy-demonstration')?.focus();document.getElementById('academy-demonstration')?.scrollIntoView({block:'start'});}}/></details>:<BeginnerPath unit={unit} onPractice={role=>{setPracticeRoute(previous=>({role,generation:previous.generation+1}));setTab('assessment');requestAnimationFrame(()=>{document.getElementById('academy-concept-practice')?.focus();document.getElementById('academy-concept-practice')?.scrollIntoView({block:'start'});});}} onDemonstration={()=>{const el=document.getElementById('academy-demonstration');const details=el?.closest('details');if(details)details.open=true;document.getElementById('academy-demonstration')?.focus();document.getElementById('academy-demonstration')?.scrollIntoView({block:'start'});}}/>)}
      <LessonTerms values={[unit.title,unit.goal,unit.example,...unit.teach]}/><LessonExplanation unit={unit}/>
      <PilotPrediction key={unit.id} unitId={unit.id} progress={progress} onChange={actions.change}/>
      {unit.id==='tournament-04'&&<PreflopWorkshop progress={progress} onChange={actions.change}/>}
      {appliedWorkshops.filter(w=>w.unitId===unit.id).map(w=><AppliedWorkshop key={w.id} workshop={w} progress={progress} onChange={actions.change}/>)}
      {compact?<details className="compact-reference" onToggle={event=>setDemonstrationOpen(event.currentTarget.open)}><summary>{t('Open the manual demonstration','展开交互演示')}</summary><div id="academy-demonstration" tabIndex={-1}>
      {course.id === 'foundations' ? <FoundationsAnimation key={unit.id} week={unit.week} active={active&&(!compact||demonstrationOpen)}/> : <CourseModelAnimation key={unit.id} course={course.id} week={unit.week} active={active&&(!compact||demonstrationOpen)}/>}
      </div></details>:<div id="academy-demonstration" tabIndex={-1}>
      {course.id === 'foundations' ? <FoundationsAnimation key={unit.id} week={unit.week} active={active&&(!compact||demonstrationOpen)}/> : <CourseModelAnimation key={unit.id} course={course.id} week={unit.week} active={active&&(!compact||demonstrationOpen)}/>}
      </div>}
      <div className="academy-reader-tabs" role="tablist" aria-label={t('Module learning stages', '单元学习阶段')}>{tabs.map((item, i) => <button id={`stage-tab-${item.id}`} key={item.id} role="tab" aria-selected={tab === item.id} aria-controls={`stage-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={event => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const position = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (i + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3; setTab(tabs[position].id); document.getElementById(`stage-tab-${tabs[position].id}`)?.focus(); }}>{item.label}</button>)}</div>
      <section id="stage-panel-lesson" role="tabpanel" aria-labelledby="stage-tab-lesson" hidden={tab !== 'lesson'}><ReadAloud active={active&&tab==='lesson'} text={text(unit.goal.en+' '+clarityFor(unit.id)!.reasoning.en+' '+clarityFor(unit.id)!.assumptions.en,unit.goal['zh-CN']+' '+clarityFor(unit.id)!.reasoning['zh-CN']+' '+clarityFor(unit.id)!.assumptions['zh-CN'])}/><details className="academy-section"><summary>{t('Optional technical detail', '想深入了解？')}</summary><h3>{t('The concept', '概念讲解')}</h3><p><GlossaryText value={unit.teach[0]}/></p><h3>{t('Method and boundaries', '方法与适用范围')}</h3><p><GlossaryText value={unit.teach[1]}/></p></details>
        {unit.visual && course.id !== 'foundations' && <LessonPicture id={unit.visual}/>}
        <div className="academy-study-cycle"><span><BookOpen size={17} aria-hidden="true"/>{t('Read & explain', '阅读与讲解')}</span><ArrowRight size={15} aria-hidden="true"/><span>{t('Work the example', '推演示例')}</span><ArrowRight size={15} aria-hidden="true"/><span>{t('Write & correct', '书写与纠错')}</span></div>
        <button className="primary" onClick={() => goStage('workshop')}>{t('Open worked example', '查看示例')}<ArrowRight size={16} aria-hidden="true"/></button></section>
      <section id="stage-panel-workshop" role="tabpanel" aria-labelledby="stage-tab-workshop" hidden={tab !== 'workshop'}><div className="academy-case"><p className="eyebrow">{t('AUTHORED CASE', '教学案例')}</p><h3>{t('Start with these inputs', '先看题目条件')}</h3><p>{<GlossaryText value={unit.example}/>}</p></div><CaseStudyVisual key={unit.id} unitId={unit.id}/><div className="academy-section"><h3>{t('Worked reasoning', '解题思路')}</h3><p>{<GlossaryText value={unit.solution}/>}</p></div>
        {unit.visual === 'odds' && <PotOddsLab/>}{unit.visual === 'ranges' && <ComboLab/>}{unit.visual === 'frequencies' && <FrequencyLab/>}
        <div className="academy-section"><h3>{t('Supplied core practice', '配套练习')}</h3><p><GlossaryText value={worksheetFor(unit.id)!.required}/></p></div><button className="primary" onClick={() => goStage('assessment')}>{t('Open workbook & checkpoint', '开始练习与测验')}<ArrowRight size={16} aria-hidden="true"/></button></section>
      <section id="stage-panel-assessment" role="tabpanel" aria-labelledby="stage-tab-assessment" hidden={tab !== 'assessment'}><Assessment unit={unit} progress={progress} actions={actions} practiceRoute={practiceRoute}/></section>
      </>}
      <footer className="academy-unit-footer"><span>{checkLabel(progress,unit.id,t)} · {progress.reviewed.includes(unit.id) ? t('Work self-reviewed', '作业已自评') : t('Written work pending', '书面作业待完成')}</span>{next && <button className="secondary" disabled={!complete} onClick={() => onUnit(next.id)}>{t('Continue to next module', '继续下一单元')}<ArrowRight size={15} aria-hidden="true"/></button>}{!next && complete && <strong>{t('Final submission self-reviewed', '期末提交已自评')}</strong>}</footer>
    </article></div>;
}

function AcademyContent({ onReview, active = true,practiceLesson,onReturnToPractice }: AcademyProps) {
  const { l, t } = useCopy(), anchor = useRef<HTMLDivElement>(null);
  const [initial] = useState<AcademyRead>(() => { try { return readAcademy(localStorage); } catch { return { progress: emptyAcademy(), available: false }; } });
  const [progress, setProgress] = useState(initial.progress), [available, setAvailable] = useState(initial.available);
  const latestProgress=useRef(progress);latestProgress.current=progress;
  const [recovery,setRecovery]=useState(initial.recovery);
  const [presentation,setPresentation]=useState<LessonPresentation>(()=>{try{return readPresentation(localStorage);}catch{return {mode:'beginner',routes:{}};}});
  const [presentationSaved,setPresentationSaved]=useState(true);
  function changePresentation(value:LessonPresentation){setPresentation(value);try{setPresentationSaved(savePresentation(localStorage,value));}catch{setPresentationSaved(false);}}
  const [view, setView] = useState<'catalog' | 'overview' | 'classroom' | 'primer' | 'review' | 'diagnostic' | 'evidence'>(()=>presentation.mode==='beginner'&&presentation.routes[initial.progress.positions[initial.progress.activeCourse]]?'classroom':'catalog');
  const [compact,setCompact]=useState(false);
  const [placement, setPlacement] = useState('all'), [resetting, setResetting] = useState(false);
  const course = courses.find(item => item.id === progress.activeCourse)!;
  const unit = course.units.find(item => item.id === progress.positions[course.id])!;
  const primaryView=view==='classroom'&&course.id==='foundations'&&presentation.mode==='beginner'&&!practiceLesson;
  const counts = learningCourseProgress(progress, course.id);
  const update:AcademyChange=change=>{const next=typeof change==='function'?change(latestProgress.current):change;if(next===latestProgress.current)return;latestProgress.current=next;setProgress(next);try{setAvailable(saveAcademy(localStorage,next));}catch{setAvailable(false);}};
  function focusContent() { requestAnimationFrame(() => { anchor.current?.focus(); anchor.current?.scrollIntoView({ block: 'start' }); }); }
  function openCourse(id: CourseId) { update({ ...progress, activeCourse: id }); setView('overview'); focusContent(); }
  function openUnit(id: string) { const target=courses.find(item=>item.units.some(unit=>unit.id===id));if(!target)return;update({ ...progress,activeCourse:target.id, positions: { ...progress.positions, [target.id]: id },viewed:{...progress.viewed,[id]:Date.now()} }); setView('classroom'); focusContent(); }
  const handledPracticeLesson=useRef(0);
  useEffect(()=>{if(!active||!practiceLesson||handledPracticeLesson.current===practiceLesson.sequence)return;handledPracticeLesson.current=practiceLesson.sequence;openUnit(practiceLesson.unitId);},[active,practiceLesson?.sequence]);
  const actions: Actions = {
    change:update,
    pass: id => { if (!progress.checkpoints.includes(id)) update({ ...progress, checkpoints: [...progress.checkpoints, id] }); },
    note: (id, value) => update({ ...progress, notes: { ...progress.notes, [id]: value }, reviewed: progress.reviewed.filter(item => item !== id) }),
    review: id => { if (!progress.reviewed.includes(id)) update({ ...progress, reviewed: [...progress.reviewed, id] }); },
  };
  function exportWorkbook() {
    downloadText(serializeWorkbook(progress,Date.now()),'riverlab-course-workbook.json');
  }
  if (view === 'primer') return <div><button className="secondary" onClick={() => setView('catalog')}><ArrowLeft size={16} aria-hidden="true"/>{t('Back to course catalog', '返回课程目录')}</button><PrimerWorkspace onReview={onReview}/></div>;
  return <section className={'academy-workspace'+(compact&&view==='classroom'?' academy-compact':'')} aria-labelledby="academy-title"><header className="academy-hero"><div><p className="eyebrow">{t('SELF-PACED POKER LEARNING', '按自己的节奏学扑克')}</p><h1 id="academy-title">{t('A course for your next level.', '从适合你的课程开始。')}</h1><p>{t('Four focused tracks, sixteen modules each. Work at your own pace: understand one idea, try a case and record a correction.', '四门课程，涵盖入门到进阶，每门包含十六个单元。每次学懂一个概念，做一道练习，再回顾自己的思路。')}</p></div><img src={`${import.meta.env.BASE_URL}tutorial/poker-study.png`} width="1536" height="1024" alt=""/></header>
    {practiceLesson&&onReturnToPractice&&<section className="tutorial-feedback" aria-label={t('Practice follow-up','实战练习后续')}><p>{t('From your completed practice hand','来自已完成的实战练习')} {practiceLesson.origin.handNumber} · {t('decision','决策')} {practiceLesson.origin.cursor+1} · {t('Guided practice; no strategy grade or independent pass is implied.','引导练习，不代表策略评分或独立测验通过。')}</p><button className="secondary" onClick={onReturnToPractice}>{t('Return to paused table','返回已暂停的牌桌')}</button></section>}
    <div className="academy-evidence"><strong>{t('Authored courses · independent study', '教学案例 · 自主学习')}</strong><span>{t('Examples are educational. Session solver outputs remain approximate; full-game MTT equilibrium quality is unmeasured.', '课程中的案例用于讲解和练习。求解器结果属于近似分析，目前尚未验证完整 MTT 博弈中的均衡精度。')}</span></div>
    <div className="academy-toolbar"><div className="academy-breadcrumbs"><button className="plain-button" onClick={() => setView('catalog')} aria-current={view === 'catalog' ? 'page' : undefined}>{t('Course catalog', '课程目录')}</button>{(view === 'overview'||view==='classroom') && <><span>/</span><button className="plain-button" onClick={() => setView('overview')}>{course.code}</button>{view === 'classroom' && <span>/ {t('Module', '单元')} {unit.week}</span>}</>}</div><details className="academy-learning-tools" open={!primaryView}><summary>{t('Learning tools','学习工具')}</summary><div className="support-actions"><button className="secondary" onClick={()=>{setView('review');focusContent();}}>{t('Review queue','复习清单')}</button><button className="secondary" onClick={()=>{setView('diagnostic');focusContent();}}>{t('Optional diagnostic','入门自测')}</button><button className="secondary" onClick={()=>{setView('evidence');focusContent();}}>{t('Local evidence','学习记录')}</button><label className="compact-toggle"><input type="checkbox" checked={compact} onChange={e=>setCompact(e.target.checked)}/>{t('Compact lesson','精简阅读')}</label><GlossaryReferenceButton/><button className="secondary" onClick={exportWorkbook}><Download size={15} aria-hidden="true"/>{t('Export workbook', '导出学习记录')}</button></div></details></div>
    {!presentationSaved&&<p role="status">{t('Your view preference could not be saved. Your learning evidence is stored separately.','课程呈现偏好未能保存。学习证据另行存储。')}</p>}
    {!available && <p className="tutorial-feedback" role="status">{t('Course progress could not be restored or saved. Keep learning here, and export your workbook before leaving.', '课程进度无法恢复或保存，仍可继续学习，请离开前导出学习记录。')}</p>}
    <WorkbookPortability progress={progress} recovery={!available?recovery:undefined} onRestored={next=>{latestProgress.current=next;setProgress(next);setAvailable(true);setRecovery(undefined);setView('catalog');}}/>
    <div ref={anchor} tabIndex={-1} className="academy-content-anchor">
    {view === 'catalog' && <><div className="academy-catalog-heading"><div><h2>{t('Choose your starting point', '选择你的起点')}</h2><p>{t('Prerequisites guide placement; every course and week remains open.', '可以根据自己的基础选择课程，也可以随时打开任何单元。')}</p></div><label>{t('Your current experience', '你对扑克有多熟悉？')}<select value={placement} onChange={event => setPlacement(event.target.value)}><option value="all">{t('Show all levels', '查看所有阶段')}</option>{courses.map(item => <option key={item.id} value={item.id}>{l(item.audience)}</option>)}</select></label></div>
      <section className="beginner-start" aria-label={t('Start from zero','从零开始')}><h3>{t('New to poker? Begin with the cards.','第一次接触扑克？先从规则学起。')}</h3><p>{t('Hold’em gives you two private cards and up to five shared cards. Your best five decide the hand; betting happens before the flop, then on the flop, turn and river. Start with the visible ranking ladder and a guided full hand, then fill one step before trying a new problem. No algebra or invented examples are needed to begin.','德州扑克中，每人有两张底牌，桌面最多发出五张公共牌。你要从中选出最强的五张来比大小。我们会先讲牌型，再带你走完一手牌，逐步练习四个下注阶段；不需要提前会代数，也不用自己编题。')}</p><button className="primary" onClick={()=>openUnit('foundations-01')}>{t('Start with poker rules','从基础规则学起')}</button></section>
      <button className="secondary academy-resume" onClick={()=>openUnit(progress.positions[progress.activeCourse])}>{t('Resume saved module','继续上次学习')} · {course.code} · {unit.week}</button><div className="academy-course-grid">{courses.map(item => { const Icon = icons[item.id], status = learningCourseProgress(progress, item.id); return <article key={item.id} className={`academy-course-card ${placement === item.id ? 'is-recommended' : ''}`}><div className="academy-card-top"><Icon size={28} aria-hidden="true"/><span>{item.code}</span>{placement === item.id && <b>{t('Suggested', '建议起点')}</b>}</div><h3>{l(item.title)}</h3><p className="academy-audience">{l(item.audience)}</p><p>{l(item.description)}</p><div className="academy-course-time"><span>16 {t('modules', '单元')}</span><span>{t('Self-paced', '自主学习')}</span><span>{t('Core + optional projects', '核心练习＋拓展项目')}</span></div><p className="academy-card-progress">{status.independentChecks}/16 {t('independent concept checks', '独立概念测验')} · {status.reviewed}/16 {t('work self-reviewed', '作业已自评')} · {status.transferCases} {t('fresh transfer correct', '新情境首次答对')}{status.importedAttempts?` · ${status.importedAttempts} ${t('imported attempts', '导入作答')}`:''}{status.historicalFixed?` · ${status.historicalFixed} ${t('historical fixed checks', '历史基础题记录')}`:''}</p><button className="primary" onClick={() => openCourse(item.id)}>{t('View course & syllabus', '查看课程安排')}<ArrowRight size={16} aria-hidden="true"/></button></article>; })}</div>
      <div className="academy-primer-link"><div><h3>{t('Only have a few minutes?', '暂时只有几分钟？')}</h3><p>{t('Start with the five-lesson visual primer. Its existing progress stays separate from module workbooks.', '可以先看五节图解入门课。这里的进度会单独保存，不影响课程练习。')}</p></div><button className="secondary" onClick={() => setView('primer')}>{t('Open quick primer', '打开入门导读')}</button></div></>}
    {view === 'overview' && <div className="academy-overview"><div className="academy-overview-heading"><span className="tutorial-badge">{course.code} · 16 {t('MODULES', '单元')}</span><h2>{l(course.title)}</h2><p>{l(course.description)}</p><button className="primary" onClick={() => openUnit(unit.id)}>{t('Enter course', '进入课程')} · {t('Module', '单元')} {unit.week}<ArrowRight size={16} aria-hidden="true"/></button></div>
      <div className="academy-overview-grid"><section><h3>{t('Who this course is for', '适合谁学习')}</h3><p>{l(course.audience)}</p><h4>{t('Before you begin', '建议先掌握')}</h4><p>{l(course.prerequisites)}</p></section><section><h3>{t('What you will be able to do', '完成后你将能做到')}</h3><ul>{course.outcomes.map((outcome, i) => <li key={i}>{l(outcome)}</li>)}</ul></section></div>
      <section className="academy-section"><h3>{t('Choose a session you can finish', '选择适合当下的学习任务')}</h3><div className="academy-schedule"><div><strong>{t('Core lesson', '核心内容')}</strong><span>{t('Read one concept and step through its example.', '理解一个概念，逐步推演其示例。')}</span></div><div><strong>{t('Independent practice', '独立练习')}</strong><span>{t('Try a supplied case; record assumptions and a correction.', '尝试题目提供的案例，记录假设与一处修正。')}</span></div><div><strong>{t('Optional project', '可选项目')}</strong><span>{t('Build the course portfolio and source notes across multiple sessions.', '分多次完成课程档案与来源笔记。')}</span></div></div><p>{t('For a short session, work one example and record one correction. Extended projects and reading are optional. Completion times have not been measured; no total-hour promise is made. Module labels do not reset your previous positions, notes or history.', '时间不多时，可以只做一个示例，记下一个需要改进的地方。拓展项目和阅读可按需选择；课程用时尚未经过实际验证，因此不承诺总学时。调整单元名称不会清除已有的学习位置、笔记或记录。')}</p><details><summary>{t('Optional coach guide', '教练使用参考')}</summary><p>{t('A coach may schedule one module per week and assess external work. The earlier 40% practice / 25% integration / 35% portfolio weights are only an optional planning example. The app does not assign these grades or certify written reasoning.', '教练可自行安排每周一单元并评阅课外作业。原先练习 40%、综合 25%、档案 35% 的权重仅是可选规划示例；应用不按此评分，也不认证书面推理。')}</p></details></section>
      <div className="academy-overview-grid"><section><h3>{t('Final portfolio', '结课作业')}</h3><p>{l(course.capstone)}</p></section><section><h3>{t('Your course record', '你的课程记录')}</h3><p>{counts.independentChecks}/16 {t('independent concept checks', '独立概念测验')} · {counts.reviewed}/16 {t('written assignments self-reviewed', '书面作业已自评')} · {counts.transferCases} {t('fresh transfer correct', '新情境首次答对')}</p>{counts.independentChecks === 16 && counts.reviewed === 16 && <strong className="positive">{t('Independent concept checks and self-reviews recorded', '独立概念测验与自评已记录')}</strong>}</section></div>
      <section className="academy-section"><h3>{t('Sixteen-module learning route', '十六单元课程安排')}</h3><p>{t('Modules 1–7 build the method; module 8 combines it. Modules 9–15 deepen and test it; module 16 builds a portfolio. An optional weekly schedule can follow the same order.', '第 1–7 单元建立方法，第 8 单元综合应用，第 9–15 单元深入检验，第 16 单元形成档案；也可按同一顺序自行安排每周学习。')}</p><ol className="academy-syllabus">{course.units.map(item => <li key={item.id}><button onClick={() => openUnit(item.id)}><span>{String(item.week).padStart(2, '0')}</span><div><strong>{l(item.title)}</strong><p>{l(item.goal)}</p></div><span>{item.kind === 'midterm' ? t('Midterm', '期中') : item.kind === 'capstone' ? t('Capstone', '期末') : <ArrowRight size={16} aria-hidden="true"/>}</span></button></li>)}</ol></section>
      <section className="academy-section"><h3>{t('Optional further reading · primary sources', '拓展阅读 · 原始资料')}</h3><ul>{course.sources.map(id => <li key={id}><a href={sources[id].url} target="_blank" rel="noreferrer">{l(sources[id].title)}</a></li>)}</ul><p className="academy-fine-print">{t('Reference reading supports the concepts. Authored cases are not quoted solver policies, and references do not certify this application.', '拓展资料可帮助理解概念。课程案例由我们设计，并非直接引用求解器策略；列出参考资料也不代表这些来源为本应用背书。')}</p></section>
    </div>}
    {view==='evidence'&&<Suspense fallback={<p>{t('Loading local evidence…','加载学习记录…')}</p>}><MeasuresView progress={progress} onChange={update} onUnit={openUnit}/></Suspense>}
    {view==='review'&&<Suspense fallback={<p>{t('Loading local review…','加载本地复习…')}</p>}><ReviewView progress={progress} onChange={update} onUnit={openUnit}/></Suspense>}
    {view==='diagnostic'&&<Suspense fallback={<p>{t('Loading diagnostic…','加载诊断…')}</p>}><DiagnosticView progress={progress} onChange={update} onUnit={openUnit}/></Suspense>}
    {view === 'classroom' && <Classroom key={unit.id+':'+(practiceLesson?.sequence??0)} course={course} unit={unit} progress={progress} actions={actions} onUnit={openUnit} active={active} compact={compact} fromPractice={practiceLesson?.unitId===unit.id} presentation={presentation} onPresentation={changePresentation}/>}
    </div>
    <footer className="academy-bottom"><span>{t('Course notebooks stay in this browser, separate from hand-library backups.', '课程学习记录保存在当前浏览器，与牌谱库备份分开。')}</span>{resetting ? <div><strong>{t('Erase all academy attempts, exposures, checkpoints and notes?', '清除全部课程作答、接触记录、检查与笔记？')}</strong><button className="secondary" onClick={() => { let ok=false; try { ok=resetAcademy(localStorage); } catch {} setAvailable(ok); if(ok){setProgress(emptyAcademy());setRecovery(undefined); setView('catalog'); setResetting(false);} }}>{t('Reset academy progress only', '仅重置课程进度')}</button><button className="secondary" onClick={() => setResetting(false)}>{t('Cancel', '取消')}</button></div> : <button className="plain-button" onClick={() => setResetting(true)}>{t('Reset academy progress', '重置课程进度')}</button>}</footer>
  </section>;
}

export function AcademyWorkspace(props:AcademyProps){return <GlossaryProvider><AcademyContent {...props}/></GlossaryProvider>;}

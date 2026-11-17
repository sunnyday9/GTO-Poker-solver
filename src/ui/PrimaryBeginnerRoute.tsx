import { useEffect,useRef } from 'react';
import type { Unit } from '../tutorial/academy';
import type { AcademyChange,AcademyProgress } from '../tutorial/academy-progress';
import type { RouteStep } from '../tutorial/lesson-presentation';
import { exerciseById } from '../tutorial/pilot-exercises';
import { partialSteps } from '../tutorial/beginner-path';
import { useLocale } from './i18n';
import { GlossaryText,LessonTerms } from './LearningGlossary';
import { BeginnerFullHand,HandRankingLadder } from './BeginnerPath';
import { FoundationsAnimation } from './FoundationsAnimation';
import { ExercisePractice } from './ExercisePractice';

export function PrimaryBeginnerRoute({unit,progress,onChange,route,onRoute,active}:{unit:Unit;progress:AcademyProgress;onChange:AcademyChange;route:RouteStep;onRoute:(value:RouteStep)=>void;active:boolean}) {
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,heading=useRef<HTMLHeadingElement>(null);
 const previousStep=useRef(route.step);
 const lastSeen=useRef(progress.attempts.at(-1)?.id),step=route.step;
 const names=[t('Recognize the idea','识别概念'),t('Understand an example','理解例题'),t('Try with support','在引导下作答'),t('Read your feedback','查看反馈'),t('Try independently','独立尝试')];
 const savedFeedback=progress.attempts.find(a=>a.id===route.feedbackId&&a.unitId===unit.id),currentExercise=savedFeedback?exerciseById(savedFeedback.exerciseId):undefined;
 const compatible=savedFeedback&&currentExercise&&savedFeedback.version===currentExercise.version&&savedFeedback.variantId===currentExercise.variantId&&savedFeedback.conceptId===currentExercise.conceptId&&savedFeedback.unitId===currentExercise.unitId&&savedFeedback.role===currentExercise.role&&savedFeedback.basis===currentExercise.basis;
 const feedback=compatible?savedFeedback:undefined,exercise=compatible?currentExercise:undefined;
 function go(next:number){onRoute({...route,step:next});requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));}
 useEffect(()=>{if(previousStep.current!==step){previousStep.current=step;heading.current?.focus({preventScroll:true});}},[step]);
 useEffect(()=>{const last=progress.attempts.at(-1);if(last&&last.id!==lastSeen.current){lastSeen.current=last.id;if(step===2&&last.unitId===unit.id&&last.role==='guided')onRoute({...route,step:3,feedbackId:last.id});}},[progress.attempts,step,unit.id]);
 return <section className="primary-beginner-route" aria-label={t('Your next learning step','下一步学习')} data-route-step={step}>
  <p className="eyebrow">{t('CURRENT STEP','当前步骤')} {step+1} / 5</p><h3 ref={heading} tabIndex={-1}>{names[step]}</h3>
  <p>{t('Move at your own pace. References and the full lesson are always available. Guided work does not count as an independent check.','按自己的节奏学习，随时可以查看参考材料或完整课程。引导练习不计入独立测验。')}</p>
  {step===0&&<><p><GlossaryText value={unit.quiz[0]}/></p><fieldset><legend>{t('Choose an interpretation','选择你的理解')}</legend>{[1,2,3].map(i=><label key={i} className="academy-answer"><input type="radio" name={'route-recognition-'+unit.id} checked={route.choice===i} onChange={()=>onRoute({...route,choice:i,checked:false})}/>{unit.quiz[i][locale]}</label>)}</fieldset>
   {route.checked?<><p role="status">{route.choice===1?t('That matches the example. Next, see why.','这与例题条件一致。接着看看原因。'):t('Compare the example’s conditions, then follow the explanation.','请对照例题条件，再看下面的讲解。')}</p><button className="primary" onClick={()=>go(1)}>{t('Continue to explanation','继续看讲解')}</button></>:<button className="primary" disabled={route.choice===null} onClick={()=>onRoute({...route,checked:true})}>{t('Check recognition','检查识别')}</button>}</>}
  {step===1&&<><p><GlossaryText value={unit.example}/></p><p><GlossaryText value={unit.solution}/></p><details><summary>{t('Manual demonstration','手动演示')}</summary>{unit.week===1?<BeginnerFullHand/>:<FoundationsAnimation week={unit.week} active={active}/>}</details><button className="primary" onClick={()=>go(2)}>{t('Try a supported question','做一道引导题')}</button></>}
  {(step===2||step===4)&&<><aside><h4>{t('Keep this idea beside your answer','作答时记住这一点')}</h4><p><GlossaryText value={unit.teach[0]}/></p>{step===2&&<p><GlossaryText value={partialSteps[unit.week-1]}/></p>}</aside><ExercisePractice key={step} unitId={unit.id} progress={progress} onChange={onChange} initialRole={step===2?'guided':'assessment'} singleStep active={active}/>{step===4&&<p>{t('Written work is still required for course completion. Use Full lesson view to open the workbook and its self-review criteria.','课程完成仍需书面作业。切换到完整课程即可填写学习记录并按标准自评。')}</p>}</>}
  {step===3&&<><p role="status">{feedback?(feedback.grade.correct?t('Correct for this guided case.','这道引导题答对了。'):t('Review this step before trying independently.','先核对这一步，再独立尝试。')):t('Your earlier response is unavailable. Review the example or try another supported question.','之前的作答记录暂不可用。可以回看例题，或再做一道引导题。')}</p>{exercise&&<p><GlossaryText value={exercise.explanation}/></p>}<p>{t('Hints, revealed answers and repeated cases remain practice. Two distinct unseen unassisted assessment answers establish only local concept evidence.','提示、答案揭示和重复题目都记为练习。两道不同新题中的独立作答仅建立本地概念证据。')}</p><button className="primary" onClick={()=>go(4)}>{t('Try an independent question','做一道独立测验题')}</button></>}
  <details className="route-references"><summary>{t('References, definitions and earlier steps','参考材料、词义与此前步骤')}</summary><LessonTerms values={[unit.title,unit.goal,unit.example,...unit.teach]}/>{unit.week===1&&<details><summary>{t('Complete ranking ladder','完整牌型阶梯')}</summary><HandRankingLadder/></details>}<p><GlossaryText value={unit.goal}/></p>{names.map((name,i)=><button key={i} className="secondary" onClick={()=>go(i)} aria-current={step===i?'step':undefined}>{i+1}. {name}</button>)}</details>
 </section>;
}

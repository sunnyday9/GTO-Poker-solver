import { useState } from 'react';
import { clarityFor } from '../tutorial/clarity';
import { text as tx } from '../tutorial/course';
import type { Unit } from '../tutorial/academy';
import { useLocale } from './i18n';
import { GlossaryText } from './LearningGlossary';
const riverSteps=[
 {title:tx('1. Caller’s equity threshold','1. 跟注者权益门槛'),question:tx('Calling costs 10 BB. How much is in the completed pot?','跟注需新增 10 BB，完成后的底池多少？'),why:tx('The 10 BB starting pot plus both 10 BB contributions makes 30 BB. A 10 BB cost needs one third of that pot on average.','原有底池 10 BB 加双方各 10 BB，共 30 BB；新增成本 10 需要平均获得该池三分之一。'),formula:'10/(10+10+10) = 1/3'},
 {title:tx('2. Bluff fraction among all bets','2. 全部下注中的诈唬占比'),question:tx('If the catcher wins only against bluffs, which part of the betting range gives one-third equity?','若抓诈牌只赢诈唬，下注范围的哪部分能提供三分之一权益？'),why:tx('Three equal-mass bluffs among nine bets give one-third equity. The denominator includes both bluffs and value.','九份等权重下注中有三份诈唬，提供三分之一权益；分母包含诈唬与价值。'),formula:'3/(3+6) = 1/3'},
 {title:tx('3. Bluff:value ratio','3. 诈唬价值比'),question:tx('Now compare those three bluffs with only the six value combos.','现在仅把三份诈唬与六份价值比较。'),why:tx('This ratio is one bluff per two value combos. It is different from the fraction of all bets that are bluffs.','该比例是一份诈唬对应两份价值，与全部下注中的诈唬占比不同。'),formula:'3:6 = 1:2'},
 {title:tx('4. Defender’s call frequency','4. 防守者跟注频率'),question:tx('How often can the defender call to make a worthless 10 BB bluff break even?','防守者以多高频率跟注，可令无价值的 10 BB 诈唬不赚不亏？'),why:tx('Calling half the time makes the bluff win the existing 10 BB on half the paths and lose its new 10 BB on half. This is a frequency, not the caller’s equity.','半数跟注使诈唬半数赢原有 10 BB、半数损失新投 10 BB；这是行动频率，不是跟注权益。'),formula:'0.5×10 − 0.5×10 = 0 BB'},
];
export function LessonExplanation({unit}:{unit:Unit}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[step,setStep]=useState(0),note=clarityFor(unit.id);if(!note)return null;
 return <section className="lesson-clarity" aria-label={t('Case-first explanation','从案例出发的讲解')} data-unit={unit.id}>
  <h3>{t('Start with a concrete case','先看一道例题')}</h3><p><GlossaryText value={unit.example}/></p><div className="clarity-question"><h3>{t('Your question','这道题要解决什么？')}</h3><p><GlossaryText value={note.question}/></p></div>
  {unit.id==='mathematics-10'?<div role="region" className="river-quantity-sequence" aria-label={t('River quantities one at a time','逐项理解河牌计算')} data-quantity={step}><h3>{riverSteps[step].title[locale]}</h3><p>{riverSteps[step].question[locale]}</p><details key={step}><summary>{t('Explain this quantity','解释这一项')}</summary><p><GlossaryText value={riverSteps[step].why}/></p><div className="clarity-formula">{riverSteps[step].formula}</div></details><div className="exercise-actions"><button className="secondary" disabled={step===0} onClick={()=>setStep(s=>s-1)}>{t('Previous quantity','上一项')}</button><button className="secondary" disabled={step===3} onClick={()=>setStep(s=>s+1)}>{t('Next quantity','下一项')}</button></div><small>{t('One question at a time; compare all four only after working through them.','先逐项回答，完成四项后再一起比较。')}</small></div>:<details><summary>{t('Work through the reasoning','查看分步讲解')}</summary><p><GlossaryText value={note.reasoning}/></p><h3>{t('Calculation or relationship','计算方法')}</h3><div className="clarity-formula">{note.formula[locale]}</div></details>}
  <details><summary>{t('Assumptions and limits','假设与适用范围')}</summary><p><GlossaryText value={note.assumptions}/></p></details>
 </section>;
}

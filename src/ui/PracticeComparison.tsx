import { useState } from 'react';
import { comparisonAvailability } from '../practice/comparison';
import type { DecisionLesson } from '../practice/coaching';
import { TRAINING_SCOPE } from '../practice/training-support';
import { useLocale } from './i18n';

export function PracticeComparison({lesson}:{lesson:DecisionLesson}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[checked,setChecked]=useState(false),v=lesson.view;
 const street=v.board.length===0?'preflop':v.board.length===3?'flop':v.board.length===4?'turn':'river';
 const support=comparisonAvailability({players:v.remaining.length,street,objective:v.objective,revision:TRAINING_SCOPE.policyRevision});
 return <section aria-label={t('Post-hand action comparison','牌局结束后的行动对比')}>
  <button className="secondary" onClick={()=>setChecked(true)}>{t('Check local study availability','查看本机分析是否可用')}</button>
  {checked&&<div role="status"><p>{support.available?t('A matching study may be requested explicitly.','可以明确请求一项条件匹配的分析。'):t('Comparison unavailable for this decision: ordinary practice has no matching validated strategic reference. No solver job was started.','本次决策暂不可进行行动对比：普通实战情境没有条件匹配且经过验证的策略参照。系统没有启动求解任务。')}</p><p>{t('You can still use the rules explanation and guided follow-up. An action mix alone does not provide action EVs or an estimated gap. Gaps are never added across streets or treated as realized loss.','你仍可查看规则说明，并完成后续引导练习。仅有行动概率不能推算行动 EV 或估计差距；系统不会跨街累加差距，也不会将其视为实际损失。')}</p></div>}
 </section>;
}

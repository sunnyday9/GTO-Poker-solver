import type { DecisionLesson, PracticeLessonRequest } from '../practice/coaching';
import { useLocale } from './i18n';
import { PracticeComparison } from './PracticeComparison';

export function PracticeCoaching({lesson,onLearn}:{lesson:DecisionLesson;onLearn?:(request:PracticeLessonRequest)=>void}) {
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,v=lesson.view;
 const topic=lesson.followUp.unitId==='tournament-08'?t('ICM and prize equity','ICM 与奖金权益'):lesson.followUp.unitId==='foundations-06'?t('Side pots and eligibility','边池与获胜资格'):lesson.followUp.unitId==='foundations-11'?t('Pot odds and call cost','底池赔率与跟注成本'):t('Legal betting amounts','合法下注金额');
 return <section className="practice-coaching" aria-label={t('Learn from this decision','从这次决策学习')}>
  <h3>{t('Rules and calculation review','规则与计算复盘')}</h3>
  <p>{t('Position','位置')}: {v.position} · {t('Objective','分析目标')}: {v.objective==='icm'?t('ICM prize equity','ICM 奖金权益'):t('Chip EV','筹码 EV')}</p>
  {v.objective==='icm'&&<p>{t('Payouts by finishing place','各名次奖金')}: {v.payouts.join(' / ')}</p>}
  <p>{t('Legal options','合法行动')}: {v.legal.passive.map(a=>a==='call'?t('Call','跟注'):a==='fold'?t('Fold','弃牌'):t('Check','过牌')).join(' / ')}{v.legal.canRaise?` · ${t('Raise-to range','加注总额范围')}: ${Math.min(v.legal.minimumRaiseTo,v.legal.maximumRaiseTo)}–${v.legal.maximumRaiseTo} ${t('chips','筹码')}${v.legal.maximumRaiseTo<v.legal.minimumRaiseTo?` (${t('short all-in only','只能以不足最低加注额的筹码全下')})`:''}`:` · ${t('Raising is not reopened or no opponent can respond.','加注权尚未重新开放，或已无人能够回应加注。')}`}</p>
  <p>{lesson.explanation[locale]}</p>
  <p>{t('Strategy grade unavailable: this review has no independently validated comparison policy. Showdown results are displayed separately above.','策略评分暂不可用：本次复盘没有经过独立验证的对比策略。摊牌结果单独显示在上方。')}</p>
  <PracticeComparison key={lesson.followUp.origin.sessionId+':'+lesson.followUp.origin.handNumber+':'+lesson.followUp.origin.cursor} lesson={lesson}/>
  {onLearn&&<button className="primary" onClick={()=>onLearn(lesson.followUp)}>{t('Try guided practice','做一道引导练习')}: {topic}</button>}
 </section>;
}

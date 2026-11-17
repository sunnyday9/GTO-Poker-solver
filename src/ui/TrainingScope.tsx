import { TRAINING_SCOPE,trainingSupportMatrix } from '../practice/training-support';
import { useLocale } from './i18n';

export function TrainingScope(){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh;
 function download(){const url=URL.createObjectURL(new Blob([JSON.stringify({scope:TRAINING_SCOPE,ordinaryPractice:trainingSupportMatrix},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='riverlab-training-support.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="practice-training-scope" aria-label={t('Supported training scope','训练支持范围')}>
  <h2>{t('Rules practice with experimental opponents','与实验性对手练习规则')}</h2>
  <p>{t('Practice legal actions, amounts and decision-time calculations. Strategy scores and best-action grades are disabled for ordinary play because a matching independent strategic reference is missing.','你可以练习合法行动、投入金额和决策时的计算。普通实战情境尚缺少条件匹配的独立策略参照，因此不提供策略分数或最优行动评分。')}</p>
  <label>{t('Practice purpose','练习目标')}<select value="rules" onChange={()=>{}}><option value="rules">{t('Rules and calculations','规则与计算')}</option><option disabled>{t('Validated strategy training — unavailable','经过验证的策略训练——暂不可用')}</option></select></label>
  <details><summary>{t('View the support matrix','查看支持范围表')}</summary>
   <p>{t('Chip EV and ICM, preflop through river, two to nine remaining players: experimental rules practice only. Small restricted reference games do not validate ordinary ranges or full-table GTO.','筹码 EV 与 ICM、翻牌前至河牌、剩余二至九人：均仅支持实验性规则练习。小型受限参照博弈不能验证普通范围或全桌 GTO 策略。')}</p>
   <p>{t('Scope version','范围版本')}: {TRAINING_SCOPE.candidate} · {t('Policy method','策略方法')}: {TRAINING_SCOPE.policyRevision}</p>
   <button className="secondary" onClick={download}>{t('Download versioned support matrix','下载带版本的支持范围表')}</button>
  </details>
 </section>;
}

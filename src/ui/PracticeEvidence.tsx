import { practiceEvidence, type PracticeEvidenceReason } from '../practice/evidence';
import type { PolicyRecord } from '../practice/session';
import { useLocale } from './i18n';

export function PracticeEvidence({record}:{record?:PolicyRecord}) {
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,evidence=practiceEvidence(record);
 const reasons:Record<PracticeEvidenceReason,string>={
  'no-policy':t('No computed policy was recorded for this decision.','本次决策没有计算策略记录。'),
  'high-fallback':t('At least 90% of continuation decisions used untrained fallback.','至少 90% 的后续决策使用未训练的回退策略。'),
  'missing-reference':t('No matching independent reference comparison is attached.','没有附带条件匹配的独立参照对比。'),
  'missing-uncertainty':t('Action-value uncertainty and action-gap intervals are unavailable.','没有行动价值不确定性或行动差距区间。'),
  'unvalidated-stratum':t('This decision’s game, objective and compute budget have no passing complete-profile quality evaluation.','本决策所属博弈、分析目标和计算预算尚未通过完整策略质量评估。'),
 };
 return <section className="practice-evidence" aria-label={t('Decision evidence','决策证据')}>
  <strong>{t('Insufficient evidence · strategy grade unavailable','证据不足 · 策略评分暂不可用')}</strong>
  <details><summary>{t('Why this decision is ungraded','为什么没有策略评分')}</summary>
   <ul>{evidence.reasons.map(reason=><li key={reason}>{reasons[reason]}</li>)}</ul>
   {record&&<><p>{t('Method','策略方法')}: {evidence.method} · {t('Objective','分析目标')}: {record.objective==='icm'?t('ICM prize equity','ICM 奖金权益'):t('Chip EV','筹码 EV')}</p>
    <p>{evidence.provenance==='supplied'?t('Restored metadata · supplied evidence, not re-evaluated.','恢复的策略记录 · 由存档提供，本次未重新验证。'):t('Computed in this session; quality remains unmeasured.','本次练习计算的策略，质量尚未验证。')}</p>
    <p>{t('Public range coverage','公共范围已训练覆盖率')}: {record.rangeCoverage===undefined?t('not recorded','未记录'):`${(record.rangeCoverage*100).toFixed(1)}%`} · {t('Untrained continuation fallback','后续未训练决策占比')}: {(record.fallback*100).toFixed(1)}%</p>
    <p>{record.episodes} {t('sampled episodes','次采样')} · {record.rootVisits} {t('root updates','次根节点更新')} · {record.passes} {t('passes','轮')} · {record.elapsedMs} ms</p></>}
   <p>{t('Coverage, sample counts, elapsed time and a completed worker are diagnostics. Low fallback alone does not validate strategy quality. Rules explanations and guided learning remain available below for your completed decisions.','覆盖率、采样次数、耗时和工作线程完成状态都只是计算指标。回退率低也不能证明策略质量。你仍可在下方查看已完成个人决策的规则说明，并进入引导练习。')}</p>
  </details>
 </section>;
}

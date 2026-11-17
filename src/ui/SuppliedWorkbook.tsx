import { worksheetFor } from '../tutorial/worksheets';
import type { AcademyChange, AcademyProgress } from '../tutorial/academy-progress';
import type { Unit } from '../tutorial/academy';
import { useLocale } from './i18n';
import { GlossaryText } from './LearningGlossary';
import { ExercisePractice } from './ExercisePractice';

export function SuppliedWorkbook({unit,progress,onChange}:{unit:Unit;progress:AcademyProgress;onChange:AcademyChange}){
 const pack=worksheetFor(unit.id)!,{locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh;
 const kind=unit.courseId==='solver-study'||unit.id==='tournament-01'||unit.id==='tournament-04'?'claims':unit.courseId==='mathematics'&&[5,6,7,8,16].includes(unit.week)?'range':unit.courseId==='tournament'&&[7,8,9,10,12,13,16].includes(unit.week)?'payout':unit.courseId==='foundations'&&[5,6,8,15,16].includes(unit.week)||unit.id==='tournament-11'?'contributions':'branches';
 const headings=kind==='claims'?t('Claim | Supplied evidence | Missing evidence | Bounded conclusion','结论 | 现有依据 | 缺少的验证 | 能支持什么结论'):kind==='range'?t('Combo/group | Prior mass | Action likelihood | Weighted mass | Normalized share','组合／分组 | 先验权重 | 行动似然 | 加权后的权重 | 归一化后的比例'):kind==='payout'?t('State | Stacks/balances | Regular prize | Immediate cash | Excluded carry','局面 | 筹码／余额 | 常规奖金 | 即时现金 | 尚未估值的累计赏金'):kind==='contributions'?t('Player | Total contribution | Eligible tier | Award | Uncalled return','玩家 | 累计投入 | 可争夺的底池层 | 分得金额 | 无人跟注的退回金额'):t('Outcome | Probability | Net payoff | Weighted contribution | Unit','结果 | 概率 | 净收益 | 加权贡献 | 单位');
 const template='\n\n'+headings+'\n'+headings.split('|').map(()=>'---').join(' | ')+'\n'+headings.split('|').map(()=>'…').join(' | ')+'\n';
 const note=progress.notes[unit.id]??'';
 return <section className="supplied-workbook" aria-label={t('Supplied case pack','题目提供的案例资料包')} data-workbook={unit.id}>
  <h3>{t('Everything needed for the core task','核心任务所需材料')}</h3><p><GlossaryText value={pack.required}/></p>
  <div className="academy-case"><h4>{t('Locally supplied inputs','本地题目条件')}</h4>{pack.inputs.map((input,i)=><p key={i}><GlossaryText value={input}/></p>)}</div>
  <ExercisePractice key={pack.exercise.id} unitId={unit.id} progress={progress} onChange={onChange} suppliedExercises={[pack.exercise]} workbook/>
  <details><summary>{t('Notebook table template','笔记表格模板')}</summary><p>{t('Copy these columns and fill them from the supplied case. Unknown values can stay explicitly unknown. Written claims remain self-reviewed.','可用以下列名整理题目提供的案例，未知值明确留为未知；书面结论仍由自己按评分标准检查。')}</p><pre className="workbook-preserved-note">{template}</pre><button className="secondary" disabled={note.length+template.length>10000} onClick={()=>onChange({...progress,notes:{...progress.notes,[unit.id]:note+template},reviewed:progress.reviewed.filter(id=>id!==unit.id)})}>{t('Append template to my notebook','将模板追加到笔记')}</button></details>
  <details><summary>{t('Reference answer and writing examples','参考答案与写作示例')}</summary><h4>{t('Satisfactory worked response','符合要求的示例回应')}</h4><p><GlossaryText value={pack.satisfactory}/></p><h4>{t('Partial response: what is missing?','不完整回应：缺少什么？')}</h4><p><GlossaryText value={pack.partial}/></p><h4>{t('Revision notes','修订说明')}</h4><p><GlossaryText value={pack.revision}/></p></details>
  <details><summary>{t('Optional reading and offline summary','可选阅读与离线摘要')}</summary><p>{pack.reading.section[locale]}</p><a href={pack.reading.url} target="_blank" rel="noreferrer">{t('Open primary-source background reading','打开原始资料背景阅读')}</a><p>{t('The core task needs no external reading. If the link is unavailable, use this local summary: ','核心任务无需外部阅读，链接不可用时可使用本地摘要：')}<GlossaryText value={pack.reading.fallback}/></p></details>
  <details><summary>{t('Optional extended project','可选拓展项目')}</summary><p><GlossaryText value={pack.extension}/></p><p>{t('This extension may ask you to author more cases or arrange another reader. It is separate from the supplied core worksheet.','拓展项目可能要求自编更多案例或安排他人评阅，与配套核心工作表分开。')}</p><h4>{t('Extension review standard','拓展项目自评标准')}</h4><p><GlossaryText value={unit.rubric}/></p></details>
 </section>;
}

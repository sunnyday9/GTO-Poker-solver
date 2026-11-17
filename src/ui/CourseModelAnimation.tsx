import { useState } from 'react';
import type { CourseId } from '../tutorial/academy';
import type { DemoModel, DemoValue } from '../tutorial/course-motion-types';
import { modelLesson } from '../tutorial/course-motion';
import { useLocale } from './i18n';
import { LessonPlayback, useLessonPlayback } from './LessonPlayback';
import './course-model-animation.css';

const number = (value: number) => Number(value.toFixed(3)).toString();
const formulaText = (formula: string) => formula.replace(/-?\d+\.\d{6,}/g, value => Number(Number(value).toFixed(6)).toString());
function ModelDiagram({ model, step }: { model: DemoModel; step: number }) {
  const { locale } = useLocale(), t = (en:string,zh:string) => locale === 'en' ? en : zh;
  const value = (v: DemoValue) => v === null ? t('Not supplied','未提供') : typeof v === 'number' ? number(v) : v[locale];
  const point = (x:number) => model.interval ? 25 + 350 * (x-model.interval.min)/(model.interval.max-model.interval.min) : 25;
  return <div className={`course-model-diagram model-${model.kind ?? 'flow'}`} data-phase={step}>
    {model.table&&<div className="model-evidence-table"><table><caption>{model.table.caption[locale]}</caption><thead><tr>{model.table.columns.map((c,i)=><th key={i} scope="col">{c[locale]}</th>)}</tr></thead><tbody>{model.table.rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} data-computed={model.table!.computedColumns.includes(j)}>{model.table!.computedColumns.includes(j)&&step<2?'…':value(v)}</td>)}</tr>)}</tbody></table></div>}
    {model.tree&&<section className="model-action-tree" aria-label={t('Payoff branches','收益分支')}><h4>{model.tree.root[locale]}</h4><ol>{model.tree.branches.map((b,i)=><li key={i}><strong>{b.label[locale]}</strong><span>{t('Probability','概率')} {number(b.probability*100)}%</span><span>{t('Net payoff','净收益')} {b.netPayoff} {b.unit}</span><span>{t('Weighted contribution','加权贡献')} {step>=2?number(b.probability*b.netPayoff):'…'} {b.unit}</span></li>)}</ol></section>}
    {model.matrix && <div className="model-payoff-matrix" aria-label={t('Hero payoff matrix; rows H/T, opponent columns H/T','你 收益矩阵，行 H/T，对手列 H/T')}><span>Hero / {t('Opponent','对手')}</span><b>H</b><b>T</b>{model.matrix.map((row,i)=><div className="model-matrix-row" key={i}><b>{i===0?'H':'T'}</b>{row.map((v,j)=><span key={j} className={step>=i+1?'is-active':''}>{v>0?'+':''}{v}</span>)}</div>)}</div>}
    {!model.table&&!model.tree&&<><div className="model-input-nodes">{model.nodes.map((item,i)=>{const shown=step>=Math.min(i+1,2),numeric=typeof item.value==='number';const peers=model.nodes.filter(n=>n.unit===item.unit&&typeof n.value==='number').map(n=>Math.abs(n.value as number));const max=item.unit==='%'?100:Math.max(1,...peers);return <div className={`model-node ${shown?'is-active':''}`} key={i} data-revealed={shown}><span className="model-node-index">{i+1}</span><span>{item.label[locale]}</span><strong>{shown?value(item.value):'…'} {shown?item.unit:''}</strong>{numeric&&<div className="model-value-track" aria-hidden="true"><i className={Number(item.value)<0?'is-negative':''} style={{transform:`scaleX(${shown?Math.min(1,Math.abs(Number(item.value))/max):0})`}}/></div>}</div>;})}</div>
    <svg className="model-flow-path" viewBox="0 0 400 65" aria-hidden="true"><path d="M67 0V15Q67 30 85 30H185Q200 30 200 48M200 0V48M333 0V15Q333 30 315 30H215Q200 30 200 48" pathLength="1" style={{strokeDasharray:1,strokeDashoffset:step>=2?0:1}}/><path d="M192 43L200 53L208 43"/><circle key={step} className={step>=2?'model-flow-token':''} cx="200" cy="30" r="5"/></svg></>}
    {model.interval && <svg className="model-interval" viewBox="0 0 400 100" role="img" aria-label={t(`Interval from ${number(model.interval.low)} to ${number(model.interval.high)}; center ${number(model.interval.mean)}`,`区间从 ${number(model.interval.low)} 至 ${number(model.interval.high)}，中心 ${number(model.interval.mean)}`)}><path d="M25 45H375" className="interval-axis"/><path d={`M${point(0)} 15V70`} className="interval-zero"/><text x={point(0)} y="91">0</text><rect x={step>=2?point(model.interval.low):point(model.interval.mean)} y="30" width={step>=2?point(model.interval.high)-point(model.interval.low):0} height="30" rx="8"/><circle cx={point(model.interval.mean)} cy="45" r="6"/><text x={point(model.interval.low)} y="20">{step>=2?number(model.interval.low):''}</text><text x={point(model.interval.high)} y="20">{step>=2?number(model.interval.high):''}</text></svg>}
    <div className={`model-result ${step===3?'is-active':''} ${step===3&&model.warning?'is-warning':''}`}><span>{model.result.label[locale]}</span><strong data-testid="model-result">{step===3?value(model.result.value):'…'} {step===3?model.result.unit:''}</strong></div>
    <code className="model-formula">{step>=2?formulaText(model.formula):t('Step forward to combine the inputs.','继续步进以合并输入。')}</code>
    <small className="model-scale-note">{model.table||model.tree?t('Computed cells appear as you step; table fractions and branch units are labeled.','随步进显示计算项；表内份额与分支单位均已标注。'):t('Bars scale within matching units; signed values are labeled.','条形在相同单位内缩放，正负值由数字标明。')}</small>
  </div>;
}
export function CourseModelAnimation({course,week,active=true}:{course:Exclude<CourseId,'foundations'>;week:number;active?:boolean}) {
  const lesson=modelLesson(course,week),{locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh;
  const [values,setValues]=useState(()=>lesson.parameters.map(p=>p.initial));
  const control=useLessonPlayback(4,active),model=lesson.build(values),step=control.step;
  const stages=[t('Inspect assumptions and choose inputs.','检查假设并选择输入。'),model.phases[0][locale],model.phases[1][locale],model.explanation[locale]];
  return <section className="lesson-animation course-model-animation" aria-label={t('Interactive lesson animation','本课交互动画')} data-course={course} data-week={week} data-step={step} data-playing={control.playing}>
    <header><p className="eyebrow">{t('INTERACTIVE MODEL · 4 STEPS','交互模型 · 4 步')}</p><h3>{lesson.title[locale]}</h3><p>{lesson.assumptions[locale]}</p></header>
    <div className="motion-parameters">{lesson.parameters.map((p,i)=><label key={i}>{p.label[locale]}{p.options?<select value={values[i]} onChange={e=>{control.seek(0);setValues(old=>old.map((v,index)=>index===i?Number(e.target.value):v));}}>{p.options.map(o=><option key={o.value} value={o.value}>{o.label[locale]}</option>)}</select>:<><output>{number(values[i])} {p.unit}</output><input type="range" aria-label={p.label[locale]} min={p.min} max={p.max} step={p.step} value={values[i]} onChange={e=>{control.seek(0);setValues(old=>old.map((v,index)=>index===i?Number(e.target.value):v));}}/></>}</label>)}</div>
    <ModelDiagram model={model} step={step}/>
    <div className="motion-caption" aria-live={control.playing?'off':'polite'}><strong>{step+1} / 4</strong><p>{stages[step]}</p></div>
    <LessonPlayback control={control} onReset={()=>setValues(lesson.parameters.map(p=>p.initial))}/>
  </section>;
}

import { useState } from 'react';
import type { AcademyChange, AcademyProgress } from '../tutorial/academy-progress';
import type { Workshop, WorkshopCase } from '../tutorial/workshop-types';
import { beginExercise, assistExercise, exposureKey, revealExerciseReferences } from '../tutorial/learning-records';
import { ExercisePractice, type PracticeVisualState } from './ExercisePractice';
import { PokerCard } from './PokerCard';
import { useLocale } from './i18n';
import { GlossaryText } from './LearningGlossary';
import { downloadText } from './WorkbookPortability';
import './applied-workshop.css';
const fmt=(v:number)=>Number(v.toFixed(6)).toString();
export function PackVisual({pack,state}:{pack:WorkshopCase;state:PracticeVisualState}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[notes,setNotes]=useState('');
 return <section className="applied-case" data-pack={pack.id} aria-label={t('Supplied applied case','专题练习案例')}><h4>{pack.title[locale]}</h4><p>{t('Use the cards and supplied tables. Open the complete model contract to check actions, payoffs and limits before calculating.','先看牌面和表格，再试着计算。需要确认允许的行动、收益计算方式或适用范围时，可以展开下方的模型说明。')}</p>{pack.board&&<div className="applied-board" aria-label={t('Currently known board','当前牌面')}>{pack.board.map(c=><PokerCard key={c} value={c}/>)}</div>}
  {pack.hands&&<div className="applied-hands">{pack.hands.map((h,i)=><figure key={i}><figcaption>{h.label[locale]}</figcaption><div className="applied-board">{h.cards.map(c=><PokerCard key={c} value={c}/>)}</div></figure>)}</div>}
  <details className="applied-contract"><summary>{t('Complete model: actions, payoffs and limits','模型说明：行动、收益与适用范围')}</summary><p><GlossaryText value={pack.intro}/></p></details>
  {pack.tables.filter(table=>!table.answer||state.revealed).map((table,i)=><div key={i} className="applied-table"><table><caption>{table.title[locale]}</caption><thead><tr>{table.columns.map((c,j)=><th key={j} scope="col">{c[locale]}</th>)}</tr></thead><tbody>{table.rows.map((row,r)=><tr key={r}>{row.map((v,c)=><td key={c}>{typeof v==='object'?v[locale]:typeof v==='number'?fmt(v):v}</td>)}</tr>)}</tbody></table></div>)}
  <label className="applied-notes">{t('Explain your model and a falsification condition (optional; self-reviewed, not saved)','写下你的假设，以及什么情况会让你改变判断（选填，仅供自评，不保存）')}<textarea maxLength={3000} value={notes} onChange={e=>setNotes(e.target.value)}/></label><p><GlossaryText value={pack.writing}/></p><button className="secondary" onClick={state.expose}>{t('Reveal reasoning and reference tables','查看解析与参考表')}</button>
  {state.revealed&&<div className="applied-reference"><h5>{t('Auditable reference','计算过程与参考答案')}</h5><p><GlossaryText value={pack.reasoning}/></p><p>{t('A satisfactory response includes intermediate quantities, units, the comparison baseline and an explicit limit. A conclusion alone is partial; add the missing chain rather than a longer paragraph. Writing remains self-reviewed.','检查一下：是否写出了计算步骤、单位、比较的基准和适用条件？只有结论还不够，重点是补清楚理由，而不是增加字数。文字说明请自行对照这些要点检查。')}</p></div>}
 </section>;
}
export function AppliedWorkshop({workshop,progress,onChange}:{workshop:Workshop;progress:AcademyProgress;onChange:AcademyChange}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[family,setFamily]=useState(0),[variant,setVariant]=useState(0),cases=workshop.families[family].cases,pack=cases[variant];
 function chooseVariant(index:number){if(cases[index].future){const earlier=cases[0].exercise;onChange(latest=>{const key=exposureKey(earlier),ex=latest.exposures[key];if(ex)return {...latest,exposures:{...latest.exposures,[key]:{...ex,revealed:true}}};const opened=beginExercise(latest,earlier,crypto.randomUUID(),Date.now(),0);return assistExercise(opened.state,opened.session,'reveal');});}setVariant(index);}
 function downloadReferences(){
  const references=workshop.families.flatMap(f=>f.cases.map(c=>c.exercise));
  onChange(latest=>revealExerciseReferences(latest,references,Date.now(),()=>crypto.randomUUID()));
  downloadText('# '+workshop.title[locale]+'\n\n'+workshop.families.flatMap(f=>f.cases).map(c=>'## '+c.id+'\n\n'+c.exercise.prompt[locale]+'\n\n'+c.reasoning[locale]+'\n\n'+c.writing[locale]).join('\n\n'),'riverlab-'+workshop.id+'-reference.md','text/markdown');
 }
 return <details className="applied-workshop" data-workshop={workshop.id}><summary>{workshop.title[locale]}</summary><p>{t('Complete local inputs. Guided baseline and changed-context variants share the normal grader. Revealing reference content records exposure; written reasoning remains qualitative. Switching cases clears the current response but preserves earlier attempts.','先做引导题，再试试条件改变后的题目。系统会核对客观答案，文字说明由你自行检查。查看解析会被记录；切换题目会清空尚未提交的回答，已提交的作答会保留。')}</p>{workshop.artifact&&<div className="applied-artifact"><p>{workshop.artifact.provenance[locale]}</p><p>SHA-256: <code>{workshop.artifact.sha256}</code></p><a href={import.meta.env.BASE_URL+workshop.artifact.url} download>{t('Download the immutable supplied study JSON','下载这份历史研究样本（JSON）')}</a></div>}<div className="applied-selectors"><label>{t('Case family','练习主题')}<select value={family} onChange={e=>{setFamily(Number(e.target.value));setVariant(0);}}>{workshop.families.map((f,i)=><option key={f.id} value={i}>{i+1}. {f.title[locale]}</option>)}</select></label><label>{t('Case variant','题目版本')}<select value={variant} onChange={e=>chooseVariant(Number(e.target.value))}>{cases.map((c,i)=><option key={c.id} value={i}>{i+1}. {c.future?t('Reveal next street / new information','查看下一轮的新信息'):i?t('Changed context','条件改变后'):t('Guided baseline','引导示例')}</option>)}</select></label></div>
  <ExercisePractice key={pack.id} unitId={workshop.unitId} suppliedExercises={[pack.exercise]} initialRole={pack.exercise.role} progress={progress} onChange={onChange} compactPrompt activityVisual={state=><PackVisual key={pack.id} pack={pack} state={state}/>}/>
  <button className="secondary" onClick={downloadReferences}>{t('Download complete case references','下载全部题目与解析')}</button>
 </details>;
}

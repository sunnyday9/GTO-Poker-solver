import { useState } from 'react';
import type { AcademyChange, AcademyProgress } from '../tutorial/academy-progress';
import { pilotActivitiesFor, pilotDiagram } from '../tutorial/pilot-visuals';
import { pilotModels } from '../tutorial/pilot-exercises';
import { ExercisePractice, type PracticeVisualState } from './ExercisePractice';
import { PokerCard } from './PokerCard';
import { useLocale } from './i18n';
import './pilot-prediction.css';

const num=(v:number)=>Number(v.toFixed(4)).toString();
export function PilotRepresentation({state}:{state:PracticeVisualState}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[step,setStep]=useState(0),[explanation,setExplanation]=useState('');
 const model=pilotDiagram(pilotModels[state.exercise.id]);
 const seek=(next:number)=>{setStep(next);if(next>0&&!state.revealed)state.expose();};
 const phases=[t('Predict from the supplied inputs','按题目条件预测'),t('Inspect the intermediate ledger','检查中间明细表'),t('Explain the relationship','解释其中关系'),t('Compare the final result','核对最终结果')];
 return <section className="pilot-representation" aria-label={t('Linked teaching representation','联动教学图解')} data-model={model.kind} data-visual-step={step}>
  <p className="pilot-phase" aria-live="polite">{step+1}/4 · {phases[step]}</p>
  <p>{t('Predict in the response fields below, or inspect immediately. Any computed visual step records an answer reveal; these shared guided cases never earn independent credit.','可先在下方回答，也可直接查看。任何含计算的图解步骤都记录为答案揭示；这些共享引导案例不计独立通过。')}</p>
  {model.kind==='side-pots'&&<>
   <h4>{t('One board, separate eligible pots','同一牌面，分池检查资格')}</h4><div className="pilot-board">{model.board.map(c=><PokerCard key={c} value={c}/>)}</div>
   <div className="pilot-table-wrap"><table><caption>{t('Contributions and hole cards · BB','投入及底牌 · BB')}</caption><thead><tr><th>{t('Player','玩家')}</th><th>{t('Total paid','累计投入')}</th><th>{t('Hole cards','底牌')}</th><th>{t('Live status','是否存活')}</th></tr></thead><tbody>{model.players.map(p=><tr key={p.id}><th>{p.id}</th><td>{p.contribution} BB</td><td><div className="pilot-hole">{p.hole.map(c=><PokerCard key={c} value={c}/>)}</div></td><td>{p.folded?t('Folded','已弃'):t('Eligible where matched','匹配层可争')}</td></tr>)}</tbody></table></div>
   {step>0&&<div className="pilot-table-wrap"><table><caption>{t('Matched contribution tiers; no one-player side pot','匹配投入层；不设单人边池')}</caption><thead><tr><th>{t('Tier','层')}</th><th>BB</th><th>{t('Eligible','有资格者')}</th><th>{t('Winner','胜者')}</th></tr></thead><tbody>{model.settled.tiers.map((tier,i)=><tr key={i}><th>{i+1}</th><td>{num(tier.amount)}</td><td>{tier.eligible.join('/')}</td><td>{step>=2?tier.winners.join('/'):'…'}</td></tr>)}</tbody></table></div>}
   {step===3&&<p className="pilot-answer">{t('Awards / returns: ','分配／退回：')}{model.players.map(p=>p.id+' '+num(model.settled.awards[p.id])+'/'+num(model.settled.returns[p.id])+' BB').join('; ')}. {t('Conserved total','守恒总额')} {num(model.settled.total)} BB</p>}
  </>}
  {model.kind==='pot-odds'&&<>
   <h4>{t('Build the final pot from three separate piles','把三堆筹码组成最终底池')}</h4><div className="pilot-pot-piles">{[[t('Existing pot before bet','下注前原有底池'),model.pot],[t('Opponent’s new bet','对手新增下注'),model.bet],[t('Your new call','你的新增跟注'),model.call]].map(([name,value],i)=><div key={i}><span>{name}</span><strong>{value} BB</strong><div className="pilot-chip-stack" aria-hidden="true">{Array.from({length:Math.ceil(Number(value)/2)},(_,i)=><i key={i}/>)}</div></div>)}</div>
   {step>0&&<p>{t('Final pot','最终底池')}: {model.pot}+{model.bet}+{model.call}=<strong>{model.finalPot} BB</strong></p>}
   {step>=2&&<p>{t('Call price = new cost / final pot','跟注价格＝新增成本／最终底池')}: {model.call}/{model.finalPot}={num(model.threshold*100)}%</p>}
   {step===3&&<p className="pilot-answer">{model.ev===undefined?t('Break-even equity ','盈亏平衡权益 ')+num(model.threshold*100)+'%':t('Assumed equity ','假设权益 ')+num(model.equity!*100)+'%; EV='+num(model.equity!)+'×'+model.finalPot+'−'+model.call+'='+num(model.ev)+' BB'}</p>}
  </>}
  {model.kind==='conditioning'&&<>
   <h4>{t('Prior mass × observed-action likelihood','先验权重 × 观测行动似然')}</h4><p>{t('Tiles represent equal prior mass units in this authored range; exact physical combos are not specified. A percentage is an action likelihood, not a win probability.','方格表示本例等量先验权重单位，未指定具体组合。百分比是行动似然，不是胜率。')}</p>
   <div className="pilot-range-groups">{[{name:t('Value','价值'),mass:model.valueMass,like:model.valueLike},{name:t('Bluff','诈唬'),mass:model.bluffMass,like:model.bluffLike}].map((g,i)=><div key={i}><h5>{g.name} · {g.mass} × {num(g.like*100)}%</h5><div className="pilot-mass-grid">{Array.from({length:g.mass},(_,n)=><span key={n} className={i?'is-bluff':'is-value'}><b>{i?'B':'V'}{n+1}</b><small>{step?num(g.like):'1'}</small></span>)}</div><p>{step?t('Observed mass: ','观测质量：')+num(g.mass*g.like):t('Prior mass: ','先验权重：')+g.mass}</p></div>)}</div>
   {step>=2&&<p>{t('Total observed mass','观测权重总和')}={num(model.value)}+{num(model.bluff)}={num(model.total)}</p>}
   {step===3&&<p className="pilot-answer">{t('Conditional bluff fraction','条件诈唬占比')}={num(model.bluff)}/{num(model.total)}={model.posterior===null?t('Undefined: zero-mass event','未定义：零权重事件'):num(model.posterior*100)+'%'}</p>}
  </>}
  {model.kind==='icm-gamble'&&<>
   <h4>{t('Translate each stack branch into regular-prize equity','将各筹码分支换成常规奖金权益')}</h4><p>{t('Complete remaining field; payouts in USD: ','完整剩余全场，美元奖金：')}{model.payouts.join('/')} · {t('Hero is first in every stack list. No bounty; exact standard ICM for this small field.','你 是每个筹码表第一位；无赏金，本小场使用精确标准 ICM。')}</p>
   <ol className="pilot-branch-tree">{[{name:t('Before','之前'),stacks:model.stacks,equity:model.before},{name:t('Win · 50%','赢 · 50%'),stacks:model.win,equity:model.winEquity},{name:t('Lose · 50%','输 · 50%'),stacks:model.lose,equity:model.loseEquity}].map((row,i)=><li key={i}><strong>{row.name}</strong><span>{t('Stacks','筹码')}: [{row.stacks.join(', ')}]</span>{step>0&&<span>{t('Hero regular-prize equity','你 常规奖金权益')}: ${num(row.equity)}</span>}</li>)}</ol>
   {step>=2&&<p>{t('Outcome-weighted prize equity','结果加权奖金权益')} = .5×{num(model.winEquity)}+.5×{num(model.loseEquity)}=${num(model.after)}</p>}
   {step===3&&<p className="pilot-answer">{t('Change in prize equity','奖金权益变化')} ${num(model.delta)}; {t('expected chips','预期筹码')} {num(model.expectedChips)} ({t('before','之前')} {model.stacks[0]}). {t('Equal expected chips need not preserve prize equity.','筹码期望相同不保证奖金权益不变。')}</p>}
  </>}
  <label className="pilot-explanation">{t('Explain before revealing (optional, self-reviewed; not saved)','揭示前解释（可选，自评；不保存）')}<textarea value={explanation} maxLength={2000} onChange={e=>setExplanation(e.target.value)} placeholder={t('Which denominator, eligible players, weights or prize branch matters here?','本例关键是哪个分母、资格、权重或奖金分支？')}/></label>
  <div className="pilot-manual-controls"><button className="secondary" disabled={step===0} onClick={()=>seek(step-1)}>{t('Previous visual step','上个图解步骤')}</button><button className="secondary" disabled={step===3} onClick={()=>seek(step+1)}>{t('Next visual step','下个图解步骤')}</button><button className="secondary" onClick={()=>seek(3)}>{t('Inspect final state now','立即查看最终状态')}</button><button className="plain-button" onClick={()=>seek(0)}>{t('Return to inputs','返回输入')}</button></div>
  <small>{state.revealed?t('Computed content has been revealed in this record. Rewinding does not erase that exposure.','本记录已揭示计算内容，倒回不会清除接触历史。'):state.hasAttempt?t('Prediction recorded; explain, inspect and compare.','已记录预测，可解释、查看并核对。'):t('No prediction submitted yet. Inspection is always available and is recorded as a reveal.','尚未提交预测；可随时查看，并记录为揭示。')}</small>
 </section>;
}

export function PilotPrediction({unitId,progress,onChange}:{unitId:string;progress:AcademyProgress;onChange:AcademyChange}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[index,setIndex]=useState(0),cases=pilotActivitiesFor(unitId);
 if(!cases.length)return null;
 const selected=cases[index];
 return <details className="pilot-prediction" data-pilot-unit={unitId}><summary>{t('Optional: predict with the visual model','可选：用图解模型作预测')}</summary><h3>{t('Predict · change inputs · explain · reveal','预测 · 改变输入 · 解释 · 揭示')}</h3><p>{t('Two supplied guided situations use the same case data and grader as concept practice. Changing the situation clears the active prediction, explanation and visual step. Previous attempts/exposure remain in your local record.','两个已知引导情境与概念练习共享数据及评分器。改变情境会清空当前预测、解释和图解步骤，历史作答与接触记录仍保留。')}</p><label>{t('Supplied input situation','题目条件情境')}<select value={index} onChange={e=>setIndex(Number(e.target.value))}>{cases.map((c,i)=><option key={c.exercise.id} value={i}>{t('Situation','情境')} {i+1} · {c.exercise.id}</option>)}</select></label><ExercisePractice key={selected.exercise.id} unitId={unitId} suppliedExercises={[selected.exercise]} progress={progress} onChange={onChange} activityVisual={state=><PilotRepresentation key={state.exercise.id} state={state}/>}/></details>;
}

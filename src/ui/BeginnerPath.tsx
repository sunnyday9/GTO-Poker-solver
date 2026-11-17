import { useState } from 'react';
import { handLadder, beginnerPrerequisites, partialSteps } from '../tutorial/beginner-path';
import type { Unit } from '../tutorial/academy';
import type { ExerciseRole } from '../tutorial/exercises';
import { useLocale } from './i18n';
import { PokerCard } from './PokerCard';
import { GlossaryText } from './LearningGlossary';
import './beginner-path.css';

export function HandRankingLadder(){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh;
 return <section className="beginner-ladder" aria-label={t('Complete hand ranking ladder','完整牌型阶梯')}><h3>{t('Nine categories · strongest first','九类牌型 · 从强到弱')}</h3><p>{t('Each row is a separate five-card example. Compare category first, then ranks within that category, then kickers. Royal flush is the ace-high straight flush in the first row.','每行是独立的五张牌例。先比类别，再比较同类点数，最后踢脚；首行 A 高同花顺即皇家同花顺。')}</p><ol>{handLadder.map((r,i)=><li key={i}><strong>{i+1}. {r.name[locale]}</strong><div className="beginner-cards">{r.cards.map(c=><PokerCard key={c} value={c}/>)}</div></li>)}</ol><p>{t('A2345 is a five-high straight; TJQKA is ace-high. QKA23 cannot wrap around. For equal full houses, compare the triple before the pair; there is no sixth-card kicker.','A2345 为五高顺子，TJQKA 为 A 高；QKA23 不能绕接。葫芦先比三条再比对子；不存在第六张踢脚。')}</p></section>;
}
const board=['Ah','7c','2d','9s','3h'];
export function BeginnerFullHand(){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[step,setStep]=useState(0);
 const names=[t('1. Blinds & deal','1. 盲注与发牌'),t('2. Preflop contributions','2. 翻牌前投入'),t('3. Flop','3. 翻牌'),t('4. Turn','4. 转牌'),t('5. River & showdown','5. 河牌与摊牌')];
 const revealed=step<2?0:step===2?3:step===3?4:5,pot=step===0?150:650;
 const descriptions=[
 t('Three players, blinds50/100 chips, no ante. A button has As Kd, B small blind50, C big blind100; sufficient stacks. Only A’s hole cards are shown. Initial pot150 chips=1.5 BB.','三人盲注50/100，无前注，筹码足够。A 庄位持 As Kd，B 小盲50，C 大盲100；先只显示 A 底牌。初始池150筹码=1.5 BB。'),
 t('A raises TO300, adding300; B folds its posted50; C calls TO300 by adding200. Totals300+50+300=650 chips. Nobody bets later. C does not add another300.','A 加注到300，新增300；B 弃掉已投50；C 新增200跟到300。累计300+50+300=650筹码，之后都不下注；C 不是再加300。'),
 t('Flop Ah 7c 2d: the first three shared cards. C checks, then A checks. The pot remains650 chips. Hero does not yet know the turn, river or C’s cards.','翻牌 Ah 7c 2d，是前三张公共牌。C 过牌，再由 A 过牌；池仍650。此时 A 未知转河及 C 底牌。'),
 t('Turn9s: a fourth shared card. Both check in C→A order; pot650. Do not use a later river in this decision-time card removal.','转牌9s，是第四张公共牌。C→A 均过牌，池650；当时排除牌不能用后来河牌。'),
 t('River3h, both check; C reveals Qs Qd. A’s best five As Ah Kd 9s 7c make one pair of aces, beating C’s queens. A receives650 chips after contributing300: net+350 for the whole hand. This known outcome does not prove a preflop strategy optimal.','河牌3h，双方过牌，C 摊 Qs Qd。A 最佳五张 As Ah Kd 9s 7c 为 A 对，胜 C 的 Q 对。A 投300后收到650，全手净+350；已知结果不证明翻牌前策略最优。'),
 ];
 return <section className="beginner-full-hand" aria-label={t('One complete guided hand','一手完整引导牌局')} data-hand-step={step}><h3>{t('Follow one whole hand','跟完一整手牌')}</h3><p>{t('Manual, untimed demonstration. Opponent cards and future streets stay covered until they become available.','手动、不限时演示；对手底牌及未来街道在到达对应时间前盖住。')}</p><div className="beginner-hand-stages">{names.map((name,i)=><button className="secondary" key={i} aria-pressed={step===i} onClick={()=>setStep(i)}>{name}</button>)}</div><h4>{t('A’s private cards','A 的底牌')}</h4><div className="beginner-cards">{['As','Kd'].map(c=><PokerCard key={c} value={c}/>)}</div><h4>{t('Shared board','公共牌')}</h4><div className="beginner-cards">{board.map((c,i)=><PokerCard key={i} value={i<revealed?c:undefined}/>)}</div><h4>{t('C’s private cards','C 的底牌')}</h4><div className="beginner-cards">{['Qs','Qd'].map((c,i)=><PokerCard key={i} value={step===4?c:undefined}/>)}</div><div aria-live="polite"><strong>{names[step]} · {pot} {t('chips','筹码')} = {pot/100} BB</strong><p>{descriptions[step]}</p></div><div className="beginner-hand-stages"><button className="secondary" disabled={!step} onClick={()=>setStep(s=>s-1)}>{t('Previous street','上一步')}</button><button className="primary" disabled={step===4} onClick={()=>setStep(s=>s+1)}>{t('Next street','下一步')}</button><button className="secondary" onClick={()=>setStep(4)}>{t('Show final state','直接看最终状态')}</button></div></section>;
}

export function BeginnerPath({unit,onPractice,onDemonstration}:{unit:Unit;onPractice:(role:ExerciseRole)=>void;onDemonstration:()=>void}){
 const {locale}=useLocale(),t=(en:string,zh:string)=>locale==='en'?en:zh,[phase,setPhase]=useState(0),[answer,setAnswer]=useState<number|null>(null),[checked,setChecked]=useState(false);
 const phases=[t('1. Recognize','1. 识别'),t('2. Watch & explain','2. 观察与解释'),t('3. Complete a step','3. 补完一步'),t('4. Try independently','4. 独立尝试'),t('5. Change the context','5. 改变情境')];
 return <section className="beginner-path" aria-label={t('Supported beginner route','新手渐进路线')} data-beginner-unit={unit.id}>
  <h3>{t('A supported route through this idea','逐步学会这个概念')}</h3><p><strong>{t('Before this module: ','本单元先修：')}</strong>{beginnerPrerequisites[unit.week-1][locale]}</p><p>{t('All stages are open and untimed. You can revisit help or choose another course at any time. Creating your own problems is optional extension work.','各阶段开放、不限时，可随时回看辅助或换课；自编题目属于可选拓展。')}</p>
  <div className="beginner-phase-buttons" aria-label={t('Choose a support stage','选择辅助阶段')}>{phases.map((name,i)=><button key={i} className="secondary" aria-pressed={phase===i} onClick={()=>setPhase(i)}>{name}</button>)}</div>
  <div className="beginner-phase-content"><h4>{phases[phase]}</h4>
   {phase===0&&<><p><GlossaryText value={unit.quiz[0]}/></p><fieldset><legend>{t('Recognition practice · no independent credit','识别练习 · 不计独立通过')}</legend>{[1,2,3].map(i=><label className="academy-answer" key={i}><input type="radio" name={'recognition-'+unit.id} checked={answer===i} onChange={()=>{setAnswer(i);setChecked(false);}}/>{unit.quiz[i][locale]}</label>)}</fieldset><button className="primary" disabled={answer===null} onClick={()=>setChecked(true)}>{t('Check recognition','检查识别')}</button>{checked&&<div role="status"><strong>{answer===1?t('That is the supported interpretation.','这是有对应数据的理解。'):t('Compare the actual inputs again.','请重新比较实际输入。')}</strong><p><GlossaryText value={unit.solution}/></p></div>}</>}
   {phase===1&&<><p>{t('Use the manual demonstration below: name the cards or chip piles before reading a formula. Explain what changes at each step.','用下方手动演示，先说清牌张或筹码堆，再看公式；解释每一步改变了什么。')}</p><button className="primary" onClick={onDemonstration}>{t('Go to guided demonstration','前往引导演示')}</button>{unit.week===1&&<details><summary>{t('One complete hand with revealed streets','按街揭示的一手完整牌局')}</summary><BeginnerFullHand/></details>}</>}
   {phase===2&&<><p><GlossaryText value={partialSteps[unit.week-1]}/></p><p>{t('Say or write the missing step first. Then open guided practice with optional hints; compare its worked answer before moving on.','先口述或写出空缺步骤，再打开可选提示的引导练习，核对推理答案后继续。')}</p><details><summary>{t('Compare with the worked model','与示范模型核对')}</summary><p><GlossaryText value={unit.solution}/></p></details><button className="primary" onClick={()=>onPractice('guided')}>{t('Open supported problem','打开支持练习')}</button></>}
   {phase===3&&<><p>{t('Choose an unseen independent case. Give the requested cards, quantities and units before opening help. Help is always available; using it records assisted practice. Two fresh unassisted cases establish only local concept evidence.','选择未见独立案例，先按题目提交牌张、数量及单位。可随时求助；使用辅助后记录为辅助练习。两个首次独立案例仅建立本地概念证据。')}</p><button className="primary" onClick={()=>onPractice('assessment')}>{t('Open independent problem','打开独立练习')}</button></>}
   {phase===4&&<><p>{t('Try a changed situation after explaining the principle. Transfer has its own record; repeating an opened case remains practice. Your written explanation is self-reviewed against the supplied exemplar and revision notes.','说清原理后尝试变式；迁移单独记录，重复已打开题仍为练习。书面解释按已知示例及修订说明自评。')}</p><button className="primary" onClick={()=>onPractice('transfer')}>{t('Open changed-context problem','打开变式练习')}</button></>}
  </div>
  {unit.week===1&&<details open><summary>{t('Keep the complete ranking ladder visible','查看完整牌型阶梯')}</summary><HandRankingLadder/></details>}
 </section>;
}

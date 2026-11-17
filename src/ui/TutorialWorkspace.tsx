import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, RotateCcw } from 'lucide-react';
import { useLocale } from './i18n';
import { callPrice, exampleCombos, lessons, text, type ExampleClass, type Lesson, type LessonId, type Text } from '../tutorial/course';
import { clearProgress, freshProgress, readProgress, writeProgress, type Progress } from '../tutorial/progress';
import './tutorial.css';
import { FrequencyPicture, LessonHighlights, LessonPicture, PotPicture } from './TutorialIllustrations';

function useText() {
  const { locale } = useLocale();
  return (en: string, zh: string) => locale === 'en' ? en : zh;
}

export function PotOddsLab() {
  const t = useText();
  const [pot, setPot] = useState(10), [bet, setBet] = useState(5), [equity, setEquity] = useState(25);
  const price = callPrice(pot, bet, equity / 100);
  return <section className="tutorial-lab" aria-labelledby="odds-lab-heading">
    <h3 id="odds-lab-heading">{t('Try the numbers', '动手调整数字')}</h3>
    <p>{t('Heads-up river · no further betting · no rake · chip EV only. The equity input is an assumption you choose.', '单挑河牌 · 无后续下注 · 无抽水 · 仅筹码 EV。权益由你假设，不是计算得出的胜率。')}</p>
    <PotPicture pot={pot} bet={bet}/>
    <div className="tutorial-sliders">
      <label>{t('Pot before opponent’s bet', '对手下注前底池')} <strong>{pot} BB</strong><input type="range" min="2" max="40" step="1" value={pot} onChange={e => setPot(Number(e.target.value))} aria-valuetext={`${pot} BB`}/></label>
      <label>{t('Opponent’s bet / your call', '对手下注额 / 你的跟注额')} <strong>{bet} BB</strong><input type="range" min="1" max="40" step="1" value={bet} onChange={e => setBet(Number(e.target.value))} aria-valuetext={`${bet} BB`}/></label>
      <label>{t('Assumed equity', '假设权益')} <strong>{equity}%</strong><input type="range" min="0" max="100" step="1" value={equity} onChange={e => setEquity(Number(e.target.value))} aria-valuetext={`${equity}%`}/></label>
    </div>
    <div className="tutorial-metrics" aria-live="polite" aria-atomic="true">
      <div><span>{t('Final pot after call', '跟注后最终底池')}</span><strong>{price.finalPot} BB</strong></div>
      <div><span>{t('Break-even equity', '盈亏平衡权益')}</span><strong>{(price.breakEven * 100).toFixed(1)}%</strong></div>
      <div><span>{t('Call EV vs folding', '相对弃牌的跟注 EV')}</span><strong>{price.ev > 0 ? '+' : ''}{price.ev.toFixed(2)} BB</strong></div>
    </div>
    <p className="tutorial-formula">{bet} / ({pot} + {bet} + {bet}) = {(price.breakEven * 100).toFixed(1)}%</p>
  </section>;
}

export function ComboLab() {
  const t = useText();
  const [hand, setHand] = useState<ExampleClass>('AKs'), [blocked, setBlocked] = useState(false);
  const combos = exampleCombos(hand, blocked);
  return <section className="tutorial-lab" aria-labelledby="combo-lab-heading">
    <h3 id="combo-lab-heading">{t('Look inside a hand class', '看看类别中的具体组合')}</h3>
    <p>{t('Select a class, then remove a known card. This is a combo counter, not an opening range.', '选择手牌类别，再移除一张已知牌。这是组合计数，不是开局范围建议。')}</p>
    <div className="tutorial-class-controls"><label>{t('Hand class', '手牌类别')}<select value={hand} onChange={e => setHand(e.target.value as ExampleClass)}><option value="AA">AA</option><option value="AKs">AKs</option><option value="AKo">AKo</option></select></label>
      <label className="tutorial-checkbox"><input type="checkbox" checked={blocked} onChange={e => setBlocked(e.target.checked)}/>{t('A♠ is known (for example, on the board)', 'A♠ 已知（例如在公共牌中）')}</label></div>
    <div aria-live="polite" aria-atomic="true"><p><strong>{hand} · {combos.length} {t('available combos', '个可用组合')}</strong></p>
      <ul className="tutorial-combos" aria-label={t('Available exact combos', '可用具体组合')}>{combos.map(combo => <li key={combo}>{combo}</li>)}</ul></div>
  </section>;
}

export function FrequencyLab() {
  const t = useText();
  const [check, setCheck] = useState(70);
  return <section className="tutorial-lab" aria-labelledby="frequency-lab-heading">
    <h3 id="frequency-lab-heading">{t('Read the proportions', '理解频率比例')}</h3>
    <p>{t('Authored notation demo. These values are not a computed poker strategy. The ten blocks show proportions, not a required sequence of actions.', '设计的符号演示，并非计算得到的扑克策略。十个方块表示比例，不是规定的行动顺序。')}</p>
    <FrequencyPicture check={check}/>
    <label className="tutorial-frequency-label">{t('Check frequency', '过牌频率')}<strong>{check}%</strong><input type="range" min="0" max="100" step="10" value={check} onChange={e => setCheck(Number(e.target.value))} aria-valuetext={`${check}%`}/></label>
    <p aria-live="polite">{t('Check', '过牌')} {check}% · {t('Bet', '下注')} {100 - check}%</p>
  </section>;
}

const rankings = [
  text('Straight flush · five consecutive cards of one suit; TJQKA is a royal flush', '同花顺 · 同花色五张连续牌；TJQKA 为皇家同花顺'),
  text('Four of a kind · four equal ranks', '四条 · 四张相同点数'), text('Full house · three equal ranks and a pair', '葫芦 · 三张相同点数加一对'),
  text('Flush · five cards of one suit', '同花 · 五张同花色'), text('Straight · five consecutive ranks', '顺子 · 五张连续点数'),
  text('Three of a kind · three equal ranks', '三条 · 三张相同点数'), text('Two pair · two different pairs', '两对 · 两组不同的对子'),
  text('One pair · two equal ranks', '一对 · 两张相同点数'), text('High card · none of the above', '高牌 · 未组成上述牌型'),
];

function LessonView({ lesson, completed, index, onPass, onMove }: { lesson: Lesson; completed: boolean; index: number; onPass: () => void; onMove: (id: LessonId) => void }) {
  const { locale } = useLocale(), t = useText();
  const l = (value: Text) => value[locale];
  const [answer, setAnswer] = useState<string | undefined>(completed ? lesson.correct : undefined);
  const [checked, setChecked] = useState(completed);
  const choice = lesson.choices.find(option => option.id === answer);
  const passed = checked && answer === lesson.correct;
  return <>
    <LessonHighlights id={lesson.id}/>
    <LessonPicture id={lesson.id}/>
    {lesson.id === 'odds' && <PotOddsLab/>}
    {lesson.id === 'ranges' && <ComboLab/>}
    {lesson.id === 'frequencies' && <FrequencyLab/>}
    <details className="tutorial-reading-details"><summary>{t('Read the full explanation', '阅读完整讲解')}</summary><div className="tutorial-reading">{lesson.paragraphs.map((paragraph, i) => <p key={i}>{l(paragraph)}</p>)}</div></details>
    {lesson.id === 'cards' && <details className="tutorial-reference"><summary>{t('Hand rankings · strongest to weakest', '牌型排序 · 从强到弱')}</summary><ol>{rankings.map((rank, i) => <li key={i}>{l(rank)}</li>)}</ol><p>{t('Compare ranks within a category, then the remaining cards (kickers). For a full house, compare the three matching cards first, then the pair.', '同类牌型先比较组成牌型的点数，再比较剩余单牌（踢脚）。葫芦先比较三条的点数，再比较对子的点数。')}</p></details>}
    <form className="tutorial-exercise" onSubmit={event => { event.preventDefault(); if (!choice) return; setChecked(true); if (answer === lesson.correct) onPass(); }}>
      <p className="eyebrow">{t('CHECK YOUR UNDERSTANDING', '检查你的理解')}</p>
      <fieldset><legend>{l(lesson.question)}</legend><div className="tutorial-choices">{lesson.choices.map(option => <label key={option.id} className={answer === option.id ? 'is-selected' : ''}>
        <input type="radio" name={`answer-${lesson.id}`} value={option.id} checked={answer === option.id} disabled={passed} onChange={() => { setAnswer(option.id); setChecked(false); }}/><span>{l(option.label)}</span>
      </label>)}</div></fieldset>
      {checked && choice && <div className={`tutorial-feedback ${passed ? 'is-correct' : ''}`} role="status"><strong>{passed ? t('Correct — lesson complete', '正确 — 本课已完成') : t('Not quite. You can try again.', '还不完全正确，可以再试一次。')}</strong><p>{l(choice.explanation)}</p>{passed && <p>{l(lesson.takeaway)}</p>}</div>}
      <div className="tutorial-exercise-actions">{passed ? <button type="button" className="secondary" onClick={() => { setAnswer(undefined); setChecked(false); }}><RotateCcw size={15} aria-hidden="true"/>{t('Practice again', '再次练习')}</button> : <button type="submit" className="primary" disabled={!answer}>{t('Check answer', '检查答案')}<Check size={16} aria-hidden="true"/></button>}
        <span>{t('No timer. Explanations are part of learning.', '不限时，理解解析也是学习的一部分。')}</span></div>
    </form>
    <div className="tutorial-lesson-footer"><button className="secondary" disabled={index === 0} onClick={() => onMove(lessons[index - 1].id)}><ArrowLeft size={16} aria-hidden="true"/>{t('Previous lesson', '上一课')}</button>
      {index < lessons.length - 1 && <button className="primary" disabled={!passed} onClick={() => onMove(lessons[index + 1].id)}>{t('Next lesson', '下一课')}<ArrowRight size={16} aria-hidden="true"/></button>}
    </div>
  </>;
}

export function TutorialWorkspace({ onReview }: { onReview: () => void }) {
  const { locale } = useLocale(), t = useText(), heading = useRef<HTMLHeadingElement>(null);
  const [initial] = useState(() => {
    try { return readProgress(localStorage); } catch { return { progress: freshProgress(), available: false }; }
  });
  const [progress, setProgress] = useState(initial.progress), [storageAvailable, setStorageAvailable] = useState(initial.available);
  const [resetting, setResetting] = useState(false), [resetCount, setResetCount] = useState(0);
  const index = lessons.findIndex(lesson => lesson.id === progress.activeLesson), lesson = lessons[index];
  const l = (value: Text) => value[locale];
  function update(next: Progress) {
    setProgress(next);
    try { setStorageAvailable(writeProgress(localStorage, next)); } catch { setStorageAvailable(false); }
  }
  function move(id: LessonId) {
    update({ ...progress, activeLesson: id });
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <section className="tutorial-workspace" aria-labelledby="tutorial-heading">
    <header className="tutorial-header"><div><p className="eyebrow">{t('LEARN BEFORE YOU SOLVE', '先理解，再求解')}</p><h1 id="tutorial-heading">{t('Poker, one decision at a time.', '扑克，从每一个决策学起。')}</h1><p>{t('See it. Try it. Understand it. Five visual lessons, from your first cards to reading a strategy.', '先看懂，再动手。五节图解课，从认识底牌到读懂策略。')}</p></div><img className="tutorial-header-art" src={`${import.meta.env.BASE_URL}tutorial/poker-study.png`} width="1536" height="1024" alt="" decoding="async"/></header>
    <div className="tutorial-course-summary"><span className="tutorial-badge">{t('BEGINNER FOUNDATIONS', '零基础入门')}</span><span>{t('About 22 minutes', '约 22 分钟')}</span><span>{t('No import or solve needed', '无需导入牌局或运行求解')}</span></div>
    <div className="tutorial-scope"><strong>{t('Authored educational examples', '教学示例')}</strong><p>{t('Teaching examples, not certified GTO. Session solver estimates remain approximate.', '用于讲解，不是经过认证的 GTO；牌局求解结果仍为近似估计。')}</p></div>
    <div className="tutorial-progress"><label htmlFor="tutorial-progress">{t('Your learning progress', '你的学习进度')} <strong>{progress.completed.length} / {lessons.length} {t('lessons complete', '课已完成')}</strong></label><progress id="tutorial-progress" max={lessons.length} value={progress.completed.length}/><small>{storageAvailable ? t('Saved in this browser · separate from library backups', '保存在当前浏览器 · 不包含在牌谱库备份中') : t('Progress could not be restored or saved. You can keep learning here; it may not survive reload.', '无法恢复或保存进度，仍可继续学习，但刷新后可能无法保留。')}</small></div>
    {progress.completed.length === lessons.length && <div className="tutorial-complete" role="status"><CheckCircle2 size={24} aria-hidden="true"/><div><h2>{t('Foundations complete', '入门课程已完成')}</h2><p>{t('You have checked the basics. Revisit any lesson, or open session review when you are ready. This is learning progress, not a strategy certification.', '你已完成基础概念检查。可以重温任意课程，也可准备好后进入牌局复盘。这是学习进度，不是策略水平认证。')}</p><button className="secondary" onClick={onReview}>{t('Open session review', '打开牌局复盘')}<ArrowRight size={15} aria-hidden="true"/></button></div></div>}
    <div className="tutorial-layout"><nav className="tutorial-lessons" aria-label={t('Tutorial lessons', '教程课程')}><ol>{lessons.map((item, i) => <li key={item.id}><button onClick={() => move(item.id)} aria-current={item.id === lesson.id ? 'step' : undefined}><span className="tutorial-lesson-number">{progress.completed.includes(item.id) ? <Check size={17} aria-hidden="true"/> : `0${i + 1}`}</span><span><strong>{l(item.title)}</strong><small>{progress.completed.includes(item.id) ? t('Completed', '已完成') : `${item.minutes} ${t('min', '分钟')}`}</small></span></button></li>)}</ol><p>{t('All lessons are open. Start at the beginning or revisit a concept.', '所有课程均可打开，从头开始或随时重温。')}</p></nav>
      <article className="tutorial-article"><header><p className="eyebrow">{t('LESSON', '第')} {index + 1} / {lessons.length}</p><h2 ref={heading} tabIndex={-1}>{l(lesson.title)}</h2><p>{l(lesson.summary)}</p></header>
        <LessonView key={`${lesson.id}-${resetCount}`} lesson={lesson} index={index} completed={progress.completed.includes(lesson.id)} onPass={() => { if (!progress.completed.includes(lesson.id)) update({ ...progress, completed: [...progress.completed, lesson.id] }); }} onMove={move}/>
      </article></div>
    <footer className="tutorial-bottom"><span>{t('Learning progress stays on this device.', '学习进度保留在当前设备中。')}</span>{resetting ? <div><span>{t('Reset all tutorial progress?', '重置全部教程进度？')}</span><button className="secondary" onClick={() => { try { setStorageAvailable(clearProgress(localStorage)); } catch { setStorageAvailable(false); } setProgress(freshProgress()); setResetCount(value => value + 1); setResetting(false); }}>{t('Reset tutorial only', '仅重置教程')}</button><button className="secondary" onClick={() => setResetting(false)}>{t('Cancel', '取消')}</button></div> : <button className="plain-button" onClick={() => setResetting(true)}><RotateCcw size={14} aria-hidden="true"/>{t('Reset tutorial progress', '重置教程进度')}</button>}</footer>
  </section>;
}

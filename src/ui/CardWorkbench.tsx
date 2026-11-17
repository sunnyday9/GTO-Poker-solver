import { useState } from 'react';
import { Check, Eye, RotateCcw } from 'lucide-react';
import { useLocale } from './i18n';
import { assessFive, bestFive, flushDraw, flushOuts, practiceDeals } from '../tutorial/card-practice';
import { exampleCombos, text, type Text } from '../tutorial/course';
import { CardFace, PokerCard } from './PokerCard';
import './card-workbench.css';

function useCopy() { const { locale } = useLocale(); return (en: string, zh: string) => locale === 'en' ? en : zh; }
const categories: Text[] = [text('high card', '高牌'), text('one pair', '一对'), text('two pair', '两对'), text('three of a kind', '三条'), text('straight', '顺子'), text('flush', '同花'), text('full house', '葫芦'), text('four of a kind', '四条'), text('straight flush', '同花顺')];

export function BestFiveWorkbench({ initialDeal = 'full-house' }: { initialDeal?: string }) {
  const t = useCopy(), { locale } = useLocale();
  const [dealId, setDealId] = useState(initialDeal), [selected, setSelected] = useState<number[]>([]), [checked, setChecked] = useState(false), [limit, setLimit] = useState(false);
  const deal = practiceDeals[dealId], result = assessFive(deal, selected);
  function toggle(index: number) { setChecked(false); setLimit(false); if (selected.includes(index)) setSelected(selected.filter(value => value !== index)); else if (selected.length < 5) setSelected([...selected, index]); else setLimit(true); }
  const titles: Record<string, string> = { 'full-house': t('Aces full of sevens', 'A 葫芦带 7 对'), 'board-straight': t('The board plays', '仅使用公共牌'), 'two-pair': t('Two pair and a kicker', '两对与踢脚') };
  return <section className="card-workbench" aria-label={t('Best-five card practice', '最佳五张选牌练习')}><header><div><span className="lesson-picture-tag">{t('HANDS-ON CARD TABLE', '动手选牌桌')}</span><h3>{t('Choose the five that count.', '选出真正计入的五张牌。')}</h3><p>{t('Tap a card to select it. Tap it again to put it back.', '点击选择一张牌，再次点击即可取消。')}</p></div><label>{t('Practice deal', '练习牌例')}<select value={dealId} onChange={event => { setDealId(event.target.value); setSelected([]); setChecked(false); setLimit(false); }}>{Object.keys(practiceDeals).map(id => <option key={id} value={id}>{titles[id]}</option>)}</select></label></header>
    <div className="photo-table"><div className="photo-table-cards"><span>{t('Your private cards', '你的底牌')}</span><div>{deal.hole.map((value, i) => <PokerCard key={value} value={value} selected={selected.includes(i)} onClick={() => toggle(i)}/>)}</div></div><div className="photo-table-cards"><span>{t('Shared board', '公共牌')}</span><div>{deal.board.map((value, i) => <PokerCard key={value} value={value} selected={selected.includes(i + 2)} onClick={() => toggle(i + 2)}/>)}</div></div></div>
    <div className="card-selection-strip"><strong aria-live="polite">{selected.length} / 5 {t('selected', '张已选')}</strong><span>{selected.length ? selected.map(i => [...deal.hole, ...deal.board][i].replace(/[shdc]/, suit => ({ s: '♠', h: '♥', d: '♦', c: '♣' })[suit]!)).join(' · ') : t('Your selected hand will appear here.', '你选择的手牌将显示在这里。')}</span></div>
    {limit && <p role="status" className="card-practice-hint">{t('Five selected. Deselect a card before adding another.', '已选五张，请先取消一张，再加入其他牌。')}</p>}
    {checked && result.status !== 'incomplete' && <div className={`card-practice-feedback ${result.status === 'best' ? 'is-correct' : ''}`} role="status"><strong>{result.status === 'best' ? t('That is a best five-card hand.', '这是最佳五张牌。') : t('A stronger five-card hand is available. Try another selection.', '还有更强的五张牌，请再试一次。')}</strong><p>{t('Your selection:', '你选出的牌型：')} {categories[result.category][locale]}</p></div>}
    <div className="card-practice-actions"><button className="primary" disabled={selected.length !== 5} onClick={() => setChecked(true)}><Check size={16} aria-hidden="true"/>{t('Check my five cards', '检查我的五张牌')}</button><button className="secondary" onClick={() => { setSelected(bestFive(deal)); setChecked(true); setLimit(false); }}><Eye size={16} aria-hidden="true"/>{t('Show a best hand', '显示一组最佳牌')}</button><button className="secondary" onClick={() => { setSelected([]); setChecked(false); setLimit(false); }}><RotateCcw size={15} aria-hidden="true"/>{t('Clear selection', '清空选择')}</button></div>
    <small>{t('Authored practice deals. This checks hand ranking, not strategy or course completion.', '设计的练习牌例，仅检查牌型，不评估策略，也不计为课程完成。')}</small></section>;
}

function CompareHands() {
  const t = useCopy(), [choice, setChoice] = useState<number | null>(null);
  return <section className="card-workbench" aria-label={t('Compare the two hands', '比较两手牌')}><header><div><span className="lesson-picture-tag">{t('THE CASE, ON THE TABLE', '把本题摆到牌桌上')}</span><h3>{t('Which five-card hand wins?', '哪手五张牌获胜？')}</h3><p>{t('Choose a hand, then read why it wins or loses.', '选择一手牌，看看获胜或落败的原因。')}</p></div></header><div className="photo-table compare-table">{[['As', 'Ks', 'Qs', 'Js', '9s'], ['9h', '8c', '7d', '6s', '5h']].map((hand, i) => <div className="photo-table-cards" key={i}><span>{t('Hand', '手牌')} {i + 1}</span><div>{hand.map(value => <PokerCard key={value} value={value}/>)}</div><button className="secondary" aria-pressed={choice === i} onClick={() => setChoice(i)}>{t('Choose hand', '选择手牌')} {i + 1}</button></div>)}</div>{choice !== null && <p className={`card-practice-feedback ${choice === 0 ? 'is-correct' : ''}`} role="status">{choice === 0 ? t('Correct. A flush beats a straight. The missing ten means hand 1 is not a straight flush.', '正确，同花大于顺子。手牌 1 缺少 T，所以不是同花顺。') : t('Hand 2 is a nine-high straight. Hand 1 is a flush, which is a stronger category.', '手牌 2 是 9 高顺子；手牌 1 是同花，类别更强。')}</p>}</section>;
}

function OutsWorkbench() {
  const t = useCopy(), [selected, setSelected] = useState<string[]>([]), [checked, setChecked] = useState(false);
  const ranks = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'];
  const known = [...flushDraw.hole, ...flushDraw.board];
  return <section className="card-workbench" aria-label={t('Find the flush outs', '找出同花补牌')}><header><div><span className="lesson-picture-tag">{t('COUNT WHAT IS STILL IN THE DECK', '数一数牌堆中还剩什么')}</span><h3>{t('Find the nine remaining spades.', '找出剩余的九张黑桃。')}</h3><p>{t('Known cards are crossed out below. Select every spade still unseen.', '下方已知牌已划去，请选出所有仍未见的黑桃。')}</p></div></header><div className="photo-table"><div className="photo-table-cards"><span>{t('Your cards', '你的底牌')}</span><div>{flushDraw.hole.map(value => <PokerCard key={value} value={value}/>)}</div></div><div className="photo-table-cards"><span>{t('Flop', '翻牌')}</span><div>{flushDraw.board.map(value => <PokerCard key={value} value={value}/>)}</div></div></div><div className="outs-card-grid">{ranks.map(rank => { const value = `${rank}s`; return known.includes(value) ? <div key={value} className="known-out-card"><PokerCard value={value}/><span>{t('Known', '已知')}</span></div> : <PokerCard key={value} value={value} selected={selected.includes(value)} onClick={() => { setChecked(false); setSelected(selected.includes(value) ? selected.filter(card => card !== value) : [...selected, value]); }}/>; })}</div><p aria-live="polite">{selected.length} / 9 {t('outs selected', '张补牌已选')}</p><button className="primary" disabled={selected.length === 0} onClick={() => setChecked(true)}>{t('Check my outs', '检查我的补牌')}</button>{checked && <p role="status" className="card-practice-feedback">{selected.length === flushOuts.length && flushOuts.every(value => selected.includes(value)) ? t('All nine found. One-card flush completion probability is 9/47 ≈ 19.15% under uniform unseen cards. Completing a flush is not a guaranteed pot win.', '九张全部找到。在未见牌均匀假设下，下一张完成同花概率为 9/47≈19.15%；完成同花不保证赢池。') : t('Keep looking: thirteen spades minus four known spades leaves nine.', '继续寻找：十三张黑桃减四张已知黑桃，还剩九张。')}</p>}</section>;
}

function PairBlockers() {
  const t = useCopy(), [blocked, setBlocked] = useState(false), combos = exampleCombos('AA');
  const suitCode: Record<string, string> = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' };
  return <section className="card-workbench" aria-label={t('AA blocker card table', 'AA 阻断牌桌')}><header><div><span className="lesson-picture-tag">{t('ONE KNOWN CARD CHANGES THE RANGE', '一张已知牌改变范围')}</span><h3>{t('Six pairs become three.', '六个对子组合变成三个。')}</h3></div></header><button className="secondary" aria-pressed={blocked} onClick={() => setBlocked(value => !value)}>{blocked ? t('Return A♠ to the unknown deck', '把 A♠ 放回未知牌堆') : t('Reveal A♠ as a known card', '将 A♠ 揭示为已知牌')}</button><div className="photo-table blocker-photo-grid">{combos.map(combo => { const removed = blocked && combo.includes('A♠'); return <div key={combo} className={removed ? 'is-blocked' : ''}><div>{[...combo.matchAll(/A([♠♥♦♣])/g)].map((match, i) => <PokerCard key={i} value={`A${suitCode[match[1]]}`}/>)}</div><span>{removed ? t('Blocked', '已阻断') : t('Available', '可用')}</span></div>; })}</div><p aria-live="polite"><strong>{blocked ? 3 : 6}</strong> {t('available AA combos', '个可用 AA 组合')}</p></section>;
}

function IcmPicture() {
  const t = useCopy(), [state, setState] = useState(0);
  const stacks = [[100, 100, 100], [200, 0, 100], [0, 200, 100]][state];
  return <section className="card-workbench" aria-label={t('ICM terminal-state comparison', 'ICM 终端状态比较')}><header><div><span className="lesson-picture-tag">{t('SAME PRIZES, DIFFERENT STACKS', '奖金相同，筹码状态不同')}</span><h3>{t('Follow the fair gamble.', '跟随公平赌博的分支。')}</h3><p>{t('Regular prizes: $50 / $30 / $20. No bounties. Standard ICM toy.', '常规奖金 $50 / $30 / $20，无赏金，标准 ICM 简化模型。')}</p></div></header><div className="icm-state-controls">{[t('Before the gamble', '赌博前'), t('Hero wins', '你 赢'), t('Hero busts', '你 出局')].map((label, i) => <button key={i} className="secondary" aria-pressed={state === i} onClick={() => setState(i)}>{label}</button>)}</div><div className="photo-table icm-photo-seats">{stacks.map((stack, i) => <div key={i}><span>{i === 0 ? 'Hero' : `${t('Player', '玩家')} ${i + 1}`}</span><div className="icm-chip-tower" aria-hidden="true">{Array.from({ length: stack / 50 }, (_, j) => <i key={j}/>)}</div><strong>{stack} {t('chips', '筹码')}</strong></div>)}</div><p className="icm-photo-value" aria-live="polite">{t('Hero regular-prize equity:', '你 常规奖金权益：')}<strong>{['$100/3 ≈ $33.33', '$130/3 ≈ $43.33', '$20'][state]}</strong></p><small>{t('A 50/50 average of the win/bust branches is $95/3 ≈ $31.67, below the original $100/3. Chips and money have different units.', '赢/出局分支各半的平均为 $95/3≈$31.67，低于原 $100/3；筹码与货币单位不同。')}</small></section>;
}

export function CaseStudyVisual({ unitId }: { unitId: string }) {
  if (unitId === 'foundations-01') return <CompareHands/>;
  if (unitId === 'foundations-02') return <BestFiveWorkbench initialDeal="board-straight"/>;
  if (unitId === 'foundations-09') return <PairBlockers/>;
  if (unitId === 'foundations-10') return <OutsWorkbench/>;
  if (unitId === 'tournament-08') return <IcmPicture/>;
  return null;
}

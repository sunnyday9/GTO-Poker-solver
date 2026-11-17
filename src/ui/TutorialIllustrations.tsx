import { useState } from 'react';
import { ArrowRight, Eye, Layers3, Percent, Target } from 'lucide-react';
import { useLocale } from './i18n';
import { text, type LessonId, type Text } from '../tutorial/course';
import { CardFace } from './PokerCard';

const highlights: Record<LessonId, { title: Text; body: Text }[]> = {
  cards: [
    { title: text('2 private + 5 shared', '2 张底牌 + 5 张公共牌'), body: text('Make your strongest five-card hand. Use zero, one, or two private cards.', '从中选出最强的五张牌，可使用零张、一张或两张底牌。') },
    { title: text('Two ways to win', '两种获胜方式'), body: text('Have the best hand at showdown, or be the last player who has not folded.', '摊牌时持有最强牌，或让其他玩家全部弃牌。') },
  ],
  betting: [
    { title: text('Watch the street', '留意当前是哪一条街'), body: text('The board grows from zero to five cards across four betting rounds.', '四轮下注过程中，公共牌从零张增加到五张。') },
    { title: text('Owe a bet? Call or fold.', '面对下注：跟注或弃牌'), body: text('You may also raise when legal. Check only when you owe nothing.', '规则允许时也可加注；无需补注时才可以过牌。') },
  ],
  odds: [
    { title: text('Count the final pot', '计算最终底池'), body: text('Include the pot, your opponent’s bet, and your own call.', '包含原底池、对手下注，以及自己的跟注。') },
    { title: text('Price is not equity', '跟注价格不等于实际权益'), body: text('Pot odds tell you the break-even equity you need, not how often you will win.', '底池赔率给出所需的盈亏平衡权益，并不告诉你会赢多少次。') },
  ],
  ranges: [
    { title: text('A class contains combos', '一个类别包含多个组合'), body: text('AKs means four suited ace-king combinations before any cards are known.', '没有已知牌时，AKs 表示四个同花 AK 组合。') },
    { title: text('Known cards remove options', '已知牌会排除组合'), body: text('A range includes possible combos and their weights, not just one guessed hand.', '范围包含可能的组合及其权重，不是猜测某一手牌。') },
  ],
  frequencies: [
    { title: text('Frequency = action choice', '频率 = 行动选择概率'), body: text('Check 70% describes how often you check, not your chance of winning.', '过牌 70% 表示选择过牌的概率，不是赢牌概率。') },
    { title: text('Always ask: which game?', '先问：模型描述哪个博弈？'), body: text('Ranges, available bets, and the payoff model limit what a result means.', '范围、可用下注额与收益模型，限定了结果的适用范围。') },
  ],
};

function useText() {
  const { locale } = useLocale();
  return (value: Text) => value[locale];
}

export function LessonHighlights({ id }: { id: LessonId }) {
  const l = useText();
  return <div className="lesson-highlights">{highlights[id].map((point, i) => <div key={i}><span className="lesson-highlight-number">0{i + 1}</span><div><h3>{l(point.title)}</h3><p>{l(point.body)}</p></div></div>)}</div>;
}

export function IllustratedCard({ value, muted = false, marked = false }: { value?: string; muted?: boolean; marked?: boolean }) {
  const l = useText();
  if (!value) return <span className="lesson-card is-back has-face" aria-label={l(text('Card not revealed', '尚未翻开的牌'))} role="img"><CardFace/></span>;
  const rank = value.slice(0, -1), suit = value.slice(-1);
  const suitName: Record<string, Text> = { '♠': text('spades', '黑桃'), '♥': text('hearts', '红桃'), '♦': text('diamonds', '方块'), '♣': text('clubs', '梅花') };
  const code = ({ '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' } as Record<string,string>)[suit];
  return <span role="img" aria-label={l(text(`${rank} of ${suitName[suit]?.en ?? suit}`, `${suitName[suit]?.['zh-CN'] ?? suit}${rank}`))} className={`lesson-card has-face ${suit === '♥' || suit === '♦' ? 'is-red' : ''} ${muted ? 'is-muted' : ''} ${marked ? 'is-marked' : ''}`}><CardFace value={`${rank === '10' ? 'T' : rank}${code}`}/></span>;
}

function BestFivePicture() {
  const l = useText(), [reveal, setReveal] = useState(false);
  return <figure className="lesson-picture best-five-picture">
    <div className="lesson-picture-heading"><span className="lesson-picture-tag">{l(text('SEE IT ON THE TABLE', '在牌桌上看一看'))}</span><span className="lesson-picture-counter">2 + 5 → 5</span></div>
    <div className="lesson-card-group"><span className="lesson-picture-label">{l(text('Your private cards', '你的底牌'))}</span><div className="lesson-card-row">{['A♠', 'K♦'].map((value, i) => <IllustratedCard key={value} value={value} muted={reveal && i === 1} marked={reveal && i === 0}/>)}</div></div>
    <div className="lesson-card-group"><span className="lesson-picture-label">{l(text('The shared board', '所有人共用的公共牌'))}</span><div className="lesson-card-row">{['A♥', 'A♣', '7♠', '7♦', '2♣'].map((value, i) => <IllustratedCard key={value} value={value} muted={reveal && i === 4} marked={reveal && i < 4}/>)}</div></div>
    <figcaption>{reveal ? l(text('AAA77 · a full house. The five outlined cards play; K♦ and 2♣ are unused.', 'AAA77 · 葫芦。带边框的五张牌计入牌型，K♦ 和 2♣ 不使用。')) : l(text('Seven cards available. Only your best five count.', '共有七张可用牌，只比较其中最佳的五张。'))}</figcaption>
    <button className="secondary" aria-pressed={reveal} onClick={() => setReveal(value => !value)}><Eye size={16} aria-hidden="true"/>{reveal ? l(text('Hide the best five', '隐藏最佳五张牌')) : l(text('Show the best five', '显示最佳五张牌'))}</button>
  </figure>;
}

function StreetPicture() {
  const l = useText(), [street, setStreet] = useState(0);
  const streets = [text('Preflop', '翻牌前'), text('Flop', '翻牌'), text('Turn', '转牌'), text('River', '河牌')];
  const count = [0, 3, 4, 5][street];
  return <figure className="lesson-picture street-picture"><span className="lesson-picture-tag">{l(text('ONE HAND, FOUR STREETS', '一手牌，四条街'))}</span>
    <div className="lesson-street-steps">{streets.map((name, i) => <button key={i} aria-pressed={street === i} onClick={() => setStreet(i)}><span>0{i + 1}</span>{l(name)}<small>{[0, 3, 4, 5][i]} {l(text('board cards', '张公共牌'))}</small></button>)}</div>
    <div className="lesson-street-board"><div className="lesson-card-row">{['A♥', '8♣', '4♦', 'J♠', '2♣'].map((value, i) => <IllustratedCard key={i} value={i < count ? value : undefined}/>)}</div><strong>{l(streets[street])} · {count} / 5</strong></div>
    <figcaption>{l(text('Tap a street to reveal its board. A betting round takes place at each stage when further betting is possible.', '点击一条街查看公共牌。只要还能继续下注，每个阶段都有一轮下注。'))}</figcaption>
  </figure>;
}

function Chips({ amount, label }: { amount: number; label: string }) {
  return <div className="lesson-chip-group"><div className="lesson-chip-stack" aria-hidden="true"><i/><i/><i/></div><strong>{amount} <small>BB</small></strong><span>{label}</span></div>;
}

export function PotPicture({ pot, bet }: { pot: number; bet: number }) {
  const l = useText();
  return <figure className="lesson-pot-picture" aria-label={l(text('How the final pot is built', '最终底池如何组成'))}><div className="lesson-pot-parts"><Chips amount={pot} label={l(text('Starting pot', '原底池'))}/><span className="lesson-math-sign" aria-hidden="true">+</span><Chips amount={bet} label={l(text('Their bet', '对手下注'))}/><span className="lesson-math-sign" aria-hidden="true">+</span><Chips amount={bet} label={l(text('Your call', '你的跟注'))}/></div><figcaption><ArrowRight size={17} aria-hidden="true"/>{l(text('Final pot', '最终底池'))}<strong>{pot + 2 * bet} BB</strong></figcaption></figure>;
}

function RangePicture() {
  const l = useText();
  return <figure className="lesson-picture range-picture"><div className="lesson-picture-heading"><span className="lesson-picture-tag">{l(text('ONE CLASS → FOUR COMBOS', '一个类别 → 四个组合'))}</span><Layers3 size={20} aria-hidden="true"/></div><div className="lesson-range-class">AKs <span>{l(text('s = suited', 's = 同花'))}</span></div><div className="lesson-combo-picture-grid">{['♠', '♥', '♦', '♣'].map(suit => <div key={suit} className="lesson-card-row"><IllustratedCard value={`A${suit}`}/><IllustratedCard value={`K${suit}`}/></div>)}</div><figcaption>{l(text('One ace + one king of the same suit. Each pair is one exact combo.', '一张 A + 一张同花色的 K，每一对都是一个具体组合。'))}</figcaption></figure>;
}

export function FrequencyPicture({ check }: { check: number }) {
  const l = useText();
  return <figure className="lesson-frequency-picture"><div className="lesson-frequency-ring" role="img" aria-label={l(text(`Check ${check}%, bet ${100 - check}%. Action frequencies, not win rates.`, `过牌 ${check}%，下注 ${100 - check}%。这是行动频率，不是赢牌概率。`))} style={{ background: `conic-gradient(var(--accent) 0% ${check}%, var(--negative) ${check}% 100%)` }}><div><Percent size={20} aria-hidden="true"/><strong>{check}%</strong><span>{l(text('check', '过牌'))}</span></div></div><figcaption><div><span className="frequency-key is-check"/>{l(text('Check', '过牌'))}<strong>{check}%</strong></div><div><span className="frequency-key is-bet"/>{l(text('Bet', '下注'))}<strong>{100 - check}%</strong></div><p><Target size={15} aria-hidden="true"/>{l(text('Action choice ≠ chance of winning', '行动选择概率 ≠ 赢牌概率'))}</p></figcaption></figure>;
}

export function LessonPicture({ id }: { id: LessonId }) {
  if (id === 'cards') return <BestFivePicture/>;
  if (id === 'betting') return <StreetPicture/>;
  if (id === 'ranges') return <RangePicture/>;
  return null;
}

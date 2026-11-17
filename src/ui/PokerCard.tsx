import { getLocale, tr } from './i18n';

const suits: Record<string, { symbol: string; name: string }> = { s: { symbol: '♠', name: 'spades' }, h: { symbol: '♥', name: 'hearts' }, d: { symbol: '♦', name: 'diamonds' }, c: { symbol: '♣', name: 'clubs' } };
export const cardName = (value: string) => getLocale() === 'zh-CN' ? `${({ s: '黑桃', h: '红桃', d: '方块', c: '梅花' } as Record<string,string>)[value[1]]}${value[0] === 'T' ? '10' : value[0]}` : `${value[0] === 'T' ? '10' : value[0]} of ${suits[value[1]].name}`;
export function CardFace({ value }: { value?: string }) {
  if (!value) return <svg viewBox="0 0 100 140" aria-hidden="true" className="poker-card-face"><rect x="1" y="1" width="98" height="138" rx="8" fill="#f3efdf"/><rect x="7" y="7" width="86" height="126" rx="5" fill="#315541"/><path d="M16 22L84 118M16 46L70 118M16 70L48 118M30 22L84 94M52 22L84 70M74 22L84 46M84 22L16 118M84 46L30 118M84 70L52 118M70 22L16 94M48 22L16 70M26 22L16 46" stroke="#b8cba0" strokeOpacity=".45" strokeWidth="2"/><rect x="13" y="16" width="74" height="108" rx="3" fill="none" stroke="#b8cba0"/></svg>;
  const rank = value[0] === 'T' ? '10' : value[0], suit = suits[value[1]].symbol;
  const color = value[1] === 'h' || value[1] === 'd' ? '#ab3f36' : '#233d32';
  const count = value[0] === 'A' ? 1 : Number(rank);
  const pips: Record<number, number[][]> = {
    1: [[50, 72]], 2: [[50, 34], [50, 110]], 3: [[50, 34], [50, 72], [50, 110]],
    4: [[32, 34], [68, 34], [32, 110], [68, 110]],
    5: [[32, 34], [68, 34], [50, 72], [32, 110], [68, 110]],
    6: [[32, 34], [68, 34], [32, 72], [68, 72], [32, 110], [68, 110]],
    7: [[32, 34], [68, 34], [50, 53], [32, 72], [68, 72], [32, 110], [68, 110]],
    8: [[32, 34], [68, 34], [50, 53], [32, 72], [68, 72], [50, 91], [32, 110], [68, 110]],
    9: [[32, 30], [68, 30], [32, 57], [68, 57], [50, 72], [32, 86], [68, 86], [32, 114], [68, 114]],
    10: [[32, 30], [68, 30], [32, 57], [68, 57], [50, 44], [50, 100], [32, 86], [68, 86], [32, 114], [68, 114]],
  };
  return <svg viewBox="0 0 100 140" aria-hidden="true" className="poker-card-face"><rect x=".7" y=".7" width="98.6" height="138.6" rx="8" fill="#f7f3e8" stroke="#d7d1bf" strokeWidth="1.4"/><path d="M6 8Q50 1 94 8V132Q50 139 6 132Z" fill="#fff" opacity=".23"/>
    <g fill={color} fontFamily="Georgia, serif" textAnchor="middle"><g><text x="13" y="22" fontSize={rank === '10' ? '17' : '20'} fontWeight="700">{rank}</text><text x="13" y="39" fontSize="16">{suit}</text></g><g transform="rotate(180 50 70)"><text x="13" y="22" fontSize={rank === '10' ? '17' : '20'} fontWeight="700">{rank}</text><text x="13" y="39" fontSize="16">{suit}</text></g>
    {pips[count] ? pips[count].map(([x, y], i) => <text key={i} x={x} y={y} fontSize={count === 1 ? '43' : '24'} dominantBaseline="middle" transform={y > 74 ? `rotate(180 ${x} ${y - 1})` : undefined}>{suit}</text>) : <><rect x="26" y="28" width="48" height="84" rx="4" fill="none" stroke={color} strokeWidth="1.4"/><text x="50" y="78" fontSize="45" fontWeight="700">{rank}</text><text x="50" y="103" fontSize="23">{suit}</text></>}
    </g></svg>;
}

export function PokerCard({ value, selected, onClick, hiddenLabel }: { value?: string; selected?: boolean; onClick?: () => void; hiddenLabel?: string }) {
  if (onClick && value) return <button className={`photo-card-control ${selected ? 'is-selected' : ''}`} type="button" onClick={onClick} aria-label={cardName(value)} aria-pressed={!!selected}><CardFace value={value}/><span className="photo-card-check" aria-hidden="true">{selected ? '✓' : '+'}</span></button>;
  return <span className="photo-card" role="img" aria-label={value ? cardName(value) : hiddenLabel ?? tr('Not dealt yet')}><CardFace value={value}/></span>;
}

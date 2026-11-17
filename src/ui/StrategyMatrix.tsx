import { tr, d } from './i18n';
import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ArrowUpRight, Grid2X2, Info, RotateCcw } from 'lucide-react';
import { ACTIONS, handClassFor, ILLUSTRATIVE_MIXES, mixGradient, rangeMatrix } from '../domain/range';
import type { Hand, ReplayState } from '../domain/types';
import { positionLabel } from '../domain/replay';
import './strategy.css';
const suitNames: Record<string, string> = { c: '♣', d: '♦', h: '♥', s: '♠' };
function comboName(cards: readonly string[]) { return cards.map(c => `${c[0]}${suitNames[c[1]]}`).join(' '); }
export function StrategyMatrix({ hand, state, atHeroDecision }: {
    hand: Hand;
    state: ReplayState;
    atHeroDecision: boolean;
}) {
    const classes = useMemo(() => rangeMatrix(state.board), [state.board.join('')]);
    // Use replay-visible private cards so the matrix does not reveal a hand before its recorded deal.
    const heroCards = state.players.find(p => p.name === hand.hero)?.cards ?? [];
    const heroClass = handClassFor(heroCards);
    const [selection, setSelection] = useState<string | null>(null), [example, setExample] = useState(false);
    const selectedLabel = selection ?? heroClass ?? 'AA';
    const selected = classes.find(c => c.label === selectedLabel)!;
    const grid = useRef<HTMLDivElement>(null);
    const mix = example && selected.available.length > 0 ? ILLUSTRATIVE_MIXES[selected.label] ?? null : null;
    const hero = hand.players.find(p => p.name === hand.hero);
    function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const row = Math.floor(index / 13), column = index % 13;
        let next = index;
        switch (event.key) {
            case 'ArrowLeft':
                next = column > 0 ? index - 1 : index;
                break;
            case 'ArrowRight':
                next = column < 12 ? index + 1 : index;
                break;
            case 'ArrowUp':
                next = row > 0 ? index - 13 : index;
                break;
            case 'ArrowDown':
                next = row < 12 ? index + 13 : index;
                break;
            case 'Home':
                next = event.ctrlKey ? 0 : row * 13;
                break;
            case 'End':
                next = event.ctrlKey ? 168 : row * 13 + 12;
                break;
            default: return;
        }
        event.preventDefault();
        setSelection(classes[next].label);
        grid.current?.querySelector<HTMLButtonElement>(`[data-hand="${classes[next].label}"]`)?.focus();
    }
    return <section className="strategy-workspace" aria-labelledby="strategy-heading">
    <div className="strategy-heading"><div><span className="eyebrow">{tr("RANGE EXPLORER")}</span><h3 id="strategy-heading">{tr("Every hand. Every action.")}</h3><p>{tr("Select a hand class to inspect its action frequencies.")}</p></div><Grid2X2 size={22} aria-hidden="true"/></div>
    <div className="strategy-context"><span>{d(hero ? `${hand.hero} · ${positionLabel(hand, hero.seat)}` : 'Hero unknown')}</span><span>{d(state.street)}</span><span>{d(hero ? `${(hero.startingStack / hand.bigBlind).toFixed(1)} bb starting stack` : 'Stack unavailable')}</span><span>{d(state.board.length ? `Board: ${state.board.join(' ')}` : 'No board dealt')}</span></div>
    <div className={`strategy-status ${example ? 'example-active' : ''}`} role="status"><Info size={15} aria-hidden="true"/><div><strong>{d(example ? 'Illustrative example — not a GTO solution' : 'No solved strategy is available for this decision')}</strong><span>{d(example ? 'Six hand classes have invented frequencies to demonstrate the display. These values do not describe your hand or tournament.' : 'Unknown frequencies are shown as unavailable, not 0%. Importing a hand history does not supply a strategy.')}</span></div></div>
    {d(!atHeroDecision && !example && <p className="matrix-node-note">{tr("This is the current replay context. Advance to a hero decision to select a decision point for future analysis.")}</p>)}
    <div className="matrix-layout">
      <div className="range-grid-area"><div className="matrix-caption"><span>{tr("169 HAND CLASSES")}</span><span>{d(classes.reduce((sum, c) => sum + c.available.length, 0).toLocaleString())}{tr(" board-compatible combos")}</span></div>
        <div ref={grid} className="range-grid" role="grid" aria-label={tr("Starting-hand strategy matrix")} aria-rowcount={13} aria-colcount={13}>
          {d(Array.from({ length: 13 }, (_, row) => <div className="range-row" role="row" key={row}>{d(classes.slice(row * 13, row * 13 + 13).map((cell, column) => {
                const cellMix = example && cell.available.length ? ILLUSTRATIVE_MIXES[cell.label] ?? null : null;
                const blocked = cell.available.length === 0;
                const description = cellMix ? ACTIONS.map(a => `${a.label} ${Math.round(cellMix[a.id] * 100)}%`).join(', ') : blocked ? 'Blocked by the board' : 'Strategy unavailable';
                return <button key={cell.label} type="button" role="gridcell" aria-rowindex={row + 1} aria-colindex={column + 1} aria-selected={cell.label === selectedLabel} aria-label={d(`${cell.label}, ${cell.available.length} combos, ${description}${cell.label === heroClass ? ', your hand class' : ''}`)} title={d(`${cell.label}: ${description}`)} tabIndex={cell.label === selectedLabel ? 0 : -1} data-hand={cell.label} className={`range-cell ${cell.kind} ${cell.label === selectedLabel ? 'selected' : ''} ${cell.label === heroClass ? 'hero-class' : ''} ${blocked ? 'blocked' : ''} ${cellMix ? 'has-mix' : ''}`} style={{ backgroundImage: mixGradient(cellMix) }} onClick={() => setSelection(cell.label)} onKeyDown={event => keyboard(event, row * 13 + column)}>
              <span>{d(cell.label)}</span><small aria-hidden="true">{d(blocked ? '×' : cell.label === heroClass ? 'YOU' : cellMix ? 'MIX' : '—')}</small>
            </button>;
            }))}</div>))}
        </div>
        <div className="matrix-orientation"><span>{tr("Diagonal: pairs")}</span><span>{tr("Above: suited (s)")}</span><span>{tr("Below: offsuit (o)")}</span></div>
        <div className="matrix-legend" aria-label={tr("Strategy action colors")}>{ACTIONS.map(a => <span key={a.id}><i style={{ background: a.color }} aria-hidden="true"/>{d(a.label)}</span>)}</div>
        <p className="matrix-help">{tr("A mixed-color cell represents a mix of actions. The percentages are action frequencies, not winning probabilities.")}{d(state.board.length > 0 && ' Postflop, different suit combinations within a class may need different strategies.')}</p>
      </div>
      <div className="hand-strategy-detail" aria-live="polite" aria-atomic="true"><div className="selected-class-heading"><div><span className="eyebrow">{tr("SELECTED HAND")}</span><h4>{d(selected.label)}</h4></div><span>{d(selected.kind)}<small>{d(selected.available.length)}{tr(" / ")}{d(selected.combos.length)}{tr(" combos")}</small></span></div>
        <span className={`mix-source ${example ? 'is-example' : ''}`}>{d(example ? mix ? 'ILLUSTRATIVE FREQUENCIES' : 'NO EXAMPLE FOR THIS CLASS' : 'SOLVER RESULT UNAVAILABLE')}</span>
        <div className="frequency-list">{d(ACTIONS.map(action => <div className="frequency-row" key={action.id}><div><span><i style={{ background: action.color }} aria-hidden="true"/>{d(action.label)}</span><strong>{d(mix ? `${Math.round(mix[action.id] * 100)}%` : '—')}</strong></div><div className="frequency-track" aria-hidden="true"><span style={{ width: `${mix ? mix[action.id] * 100 : 0}%`, background: action.color }}/></div></div>))}</div>
        <div className="strategy-ev"><span>{tr("Expected value")}</span><strong>{tr("Unavailable")}</strong></div>
        <details className="combo-details"><summary>{tr("Specific card combinations ")}<span>{d(selected.available.length)}</span></summary><p>{tr("Struck-out combos contain a board card. Opponents' private cards are not used as blockers.")}</p><div>{d(selected.combos.map(combo => <span key={combo.join('')} className={combo.some(c => state.board.includes(c)) ? 'combo-blocked' : ''}>{d(comboName(combo))}</span>))}</div></details>
        {d(heroClass && selection && selectedLabel !== heroClass && <button className="secondary back-to-hero" onClick={() => setSelection(null)}><RotateCcw size={13}/>{tr("Back to your ")}{d(heroClass)}</button>)}
      </div>
    </div>
    <div className="matrix-example-controls"><p>{d(example ? 'Example display only. No solver has been run.' : 'See how a mixed strategy will look before solver integration.')}</p><button className="secondary" aria-pressed={example} onClick={() => { setExample(!example); if (!example && !ILLUSTRATIVE_MIXES[selectedLabel])
        setSelection('AKs'); }}>{d(example ? 'Hide illustrative example' : 'Preview illustrative example')}<ArrowUpRight size={13}/></button></div>
  </section>;
}

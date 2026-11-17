import { tr, d } from './i18n';
import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ArrowLeft, Download, Grid2X2 } from 'lucide-react';
import { handClassFor, rangeMatrix } from '../domain/range';
import { aggregateStrategies, strategyGradient } from '../solver/node-strategy';
import type { BrowserSolveSnapshot } from '../solver/browser-session';
import type { NodeStrategy } from '../solver/node-strategy';
import { bb, bbAction, bbNode } from './bb-units';
import './strategy.css';
import './solver.css';
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
interface Props {
    bigBlind: number;
    evUnits?: { divisor:number;label:string };
    snapshot?: {
        schema: string;
        engine: string;
        specification: {
            board: string[];
            pot: number;
            stacks: number[];
        };
        node: NodeStrategy | null;
        nodeError?: string | null;
        iterations: number;
        informationSets: number;
        elapsedMs: number;
        phase: string;
        quality?: BrowserSolveSnapshot['quality'];
        maxStandardError?: number|null;
        exact?: { exploitability: number };
        worlds?: number;
    };
    board: readonly string[];
    path: string[];
    onNavigate: (path: string[]) => void;
    label: string;
    pending?: boolean;
    error?: string;
    canInspect?: boolean;
    canInspectPath?: (path: string[]) => boolean;
    inspectionNotice?: string;
    recordedOnly?: boolean;
    heroCards?: string[];
    actorNames?: [
        string,
        string
    ];
    status?: string;
    idPrefix?: string;
    hideQuality?: boolean;
    nodeTitle?: string;
    playersDescription?: string;
    evDescription?: string;
}
export function StrategyResult({ bigBlind, evUnits, snapshot, board, path, onNavigate, label, pending = false, error = '', canInspect = true, canInspectPath = () => true, inspectionNotice = '', recordedOnly = false, heroCards = [], actorNames, status = '', idPrefix = 'solver', hideQuality = false, nodeTitle, playersDescription, evDescription }: Props) {
    const node = snapshot?.node && JSON.stringify(snapshot.node.path) === JSON.stringify(path) ? snapshot.node : null;
    const money = (value:number) => bb(value,bigBlind);
    const evDivisor=evUnits?.divisor??bigBlind,evLabel=evUnits?.label??'BB';
    const evAmount=(value:number)=>(value/evDivisor).toLocaleString('en-US',{maximumFractionDigits:evLabel==='BB'?3:2});
    const actions = useMemo(()=>node?.actions.map(a=>({...a,label:bbAction(a,bigBlind)}))??[],[node,bigBlind]);
    const classes = useMemo(() => {
        try {
            return rangeMatrix(board);
        }
        catch {
            return rangeMatrix([]);
        }
    }, [board.join('')]);
    const [selection, setSelection] = useState(handClassFor(heroCards) ?? 'KK'), [combo, setCombo] = useState(heroCards.join('') || 'all');
    const selected = classes.find(c => c.label === selection)!;
    const heroClass = handClassFor(heroCards);
    const strategies = useMemo(() => new Map(classes.map(cell => [cell.label, aggregateStrategies(node?.rows.filter(r => r.handClass === cell.label) ?? [])])), [classes, node]);
    const included = useMemo(() => new Set(node?.rangeCombos?.map(r => r.handClass)), [node]);
    const rows = node?.rows.filter(r => r.handClass === selection) ?? [];
    const selectedCombo = rows.find(r => r.hand === combo || r.hand === combo.slice(2) + combo.slice(0, 2))?.hand ?? 'all';
    const detail = aggregateStrategies(selectedCombo === 'all' ? rows : rows.filter(r => r.hand === selectedCombo));
    const grid = useRef<HTMLDivElement>(null);
    function navigate(next: string[]) { setCombo('all'); onNavigate(next); }
    function keyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const row = Math.floor(index / 13), col = index % 13;
        const next = { ArrowLeft: Math.max(row * 13, index - 1), ArrowRight: Math.min(row * 13 + 12, index + 1), ArrowUp: Math.max(col, index - 13), ArrowDown: Math.min(156 + col, index + 13), Home: event.ctrlKey ? 0 : row * 13, End: event.ctrlKey ? 168 : row * 13 + 12 }[event.key];
        if (next === undefined)
            return;
        event.preventDefault();
        setSelection(classes[next].label);
        setCombo('all');
        grid.current?.querySelector<HTMLButtonElement>(`[data-hand="${classes[next].label}"]`)?.focus();
    }
    function exportResult() {
        if (!snapshot)
            return;
        const gap=snapshot.quality?.exploitability??snapshot.exact?.exploitability;
        const url = URL.createObjectURL(new Blob([JSON.stringify({ ...snapshot, browserStatus: status, units:{raw:evLabel==='BB'?'solver accounting units':'chip state and minor-currency EV',display:'BB state',ev:evLabel,rawUnitsPerBB:bigBlind,rawEVUnitsPerDisplayUnit:evDivisor,actionIds:'raw solver units'}, normalized:{unit:evLabel==='BB'?'BB':'mixed',stateUnit:'BB',evUnit:evLabel,node:snapshot.node?bbNode(snapshot.node,bigBlind,evDivisor):null,exploitability:gap==null?null:gap/evDivisor,maxStandardError:snapshot.maxStandardError==null?null:snapshot.maxStandardError/evDivisor} }, null, 2)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = snapshot.schema.startsWith('riverlab.session-decision.')?'riverlab-session-decision.json':'riverlab-river-solve.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    const unavailable = !node ? 'Waiting for this decision’s result.' : node.status === 'terminal' ? 'Terminal node · no action remains.' : node.status === 'unreachable' ? 'No range reach at this decision' : '';
    const selectedKind = selected.label.length === 2 ? 'pair' : selected.label.endsWith('s') ? 'suited' : 'offsuit';
    return <div className="solve-results">
      {inspectionNotice&&<p className="solve-hint" role="status">{inspectionNotice}</p>}
      {d(!hideQuality && <section className={`solve-quality ${error ? 'has-error' : ''}`} aria-live="polite">
        <div className="solve-quality-heading"><div><span className={`solve-dot ${pending ? 'pulsing' : ''}`}/><strong>{d(label)}</strong></div><button className="icon-button" aria-label={tr("Export strategy JSON")} disabled={!snapshot} onClick={exportResult}><Download size={16}/></button></div>
        {d(error && <p role="alert">{d(error)}</p>)}
        {d(snapshot?.quality && <><div className="solve-quality-metrics"><div><span>{tr("Finite-tree exploitability")}</span><strong>{d(snapshot.quality.exploitability === null ? '—' : evAmount(snapshot.quality.exploitability))} <small>{evLabel}</small></strong><small>{d(snapshot.quality.exploitability === null ? 'unavailable' : `${(100 * snapshot.quality.exploitability / snapshot.specification.pot).toFixed(3)}% of starting pot`)}</small></div><div><span>{tr("Iterations")}</span><strong>{d(snapshot.iterations.toLocaleString())}</strong><small>{d(snapshot.informationSets.toLocaleString())}{tr(" information sets")}</small></div><div><span>{tr("Elapsed")}</span><strong>{d((snapshot.elapsedMs / 1000).toFixed(1))}<small>{tr(" s")}</small></strong><small>{d(snapshot.worlds?.toLocaleString())}{tr(" compatible hand pairs")}</small></div></div><p>{tr("Exact best-response measurement for this supplied heads-up river tree. This is not a full-game or tournament equilibrium claim.")}</p></>)}
      </section>)}
      <section className="solve-matrix strategy-workspace" aria-labelledby={`${idPrefix}-computed-heading`}>
        <div className="strategy-heading"><div><span className="eyebrow">{tr("COMPUTED ACTION FREQUENCIES")}</span><h2 id={`${idPrefix}-computed-heading`}>{d(nodeTitle ?? (node?.player === 0 ? `${actorNames?.[0] ?? 'OOP'} · OOP to act` : node?.player === 1 ? `${actorNames?.[1] ?? 'IP'} · IP to act` : 'Strategy matrix'))}</h2><p>{d(playersDescription ?? `Pot ${money(node?.pot ?? snapshot?.specification.pot ?? 0)} BB · 2 players remaining in hand`)}</p></div>{d(hideQuality ? <button className="icon-button" aria-label={tr("Export strategy JSON")} disabled={!snapshot} onClick={exportResult}><Download size={16}/></button> : <Grid2X2 size={22}/>)}</div>
        {d(!recordedOnly && <><div className="solve-path"><button className="secondary" disabled={!path.length || !canInspect || !canInspectPath([])} onClick={() => navigate([])}>{tr("River start")}</button>{d(path.map((action, i) => <button className="secondary" key={i} disabled={!canInspect || !canInspectPath(path.slice(0, i + 1))} onClick={() => navigate(path.slice(0, i + 1))}>{d(action.startsWith('r:')?`Raise to ${money(Number(action.slice(2)))} BB`:action.charAt(0).toUpperCase()+action.slice(1))}</button>))}{d(path.length > 0 && <button className="secondary" disabled={!canInspect || !canInspectPath(path.slice(0, -1))} onClick={() => navigate(path.slice(0, -1))}><ArrowLeft size={12}/>{tr("Previous node")}</button>)}</div><div className="solve-next"><span>{tr("Explore next action")}</span>{d(node?.status === 'decision' ? actions.map(action => <button className="secondary" key={action.id} disabled={!canInspect || !canInspectPath([...path, action.id])} onClick={() => navigate([...path, action.id])}>{d(action.label)}</button>) : <p>{d(unavailable)}</p>)}</div></>)}
        {d(recordedOnly && <p className="matrix-help">{tr("Use the analysed decision controls to move through recorded actions.")}</p>)}
        {d((error || unavailable) && <p className="matrix-node-note" role="status">{d(error || unavailable)}</p>)}
        <div className="matrix-layout"><div className="range-grid-area"><div className="matrix-caption"><span>{d([...strategies.values()].filter(Boolean).length)}{tr(" / 169 CLASSES COMPUTED")}</span><span>{d(node?.rows.filter(r => r.trained).length ?? 0)}{tr(" computed combos")}</span></div>
          <div className="range-grid" ref={grid} role="grid" aria-label={tr("Computed strategy matrix")} aria-rowcount={13} aria-colcount={13}>{d(Array.from({ length: 13 }, (_, row) => <div className="range-row" role="row" key={row}>{d(classes.slice(row * 13, row * 13 + 13).map((cell, col) => {
                const strategy = strategies.get(cell.label), blocked = !cell.available.length, out = !!node && !included.has(cell.label), mix = !!strategy;
                const description = blocked ? 'Blocked by the board' : out ? 'Excluded from input range' : strategy ? strategy.actions.map(a => `${actions.find(b => b.id === a.id)?.label}: ${percent(a.frequency)}`).join(', ') : 'Strategy unavailable';
                return <button key={cell.label} role="gridcell" data-hand={cell.label} aria-selected={selection === cell.label} aria-label={d(`${cell.label}, ${description}`)} title={d(`${cell.label}: ${description}`)} tabIndex={selection === cell.label ? 0 : -1} onKeyDown={e => keyboard(e, row * 13 + col)} onClick={() => { setSelection(cell.label); setCombo('all'); }} className={`range-cell ${cell.label.length === 2 ? 'pair' : cell.label.endsWith('s') ? 'suited' : 'offsuit'} ${blocked ? 'blocked' : ''} ${out ? 'range-excluded' : ''} ${mix ? 'has-mix' : ''} ${selection === cell.label ? 'selected' : ''} ${heroClass === cell.label ? 'hero-class' : ''}`} style={{ backgroundImage: strategyGradient(node?.actions ?? [], strategy ?? null) }}><span>{d(cell.label)}</span><small>{d(blocked ? '×' : out ? 'OUT' : strategy ? `C${strategy.rows.length}` : '—')}</small></button>;
            }))}</div>))}</div>
          <div className="matrix-orientation"><span>{tr("Pairs on diagonal")}</span><span>{tr("Suited above")}</span><span>{tr("Offsuit below")}</span></div><div className="matrix-legend">{actions.map(a => <span key={a.id}><i style={{ background: a.color }}/>{d(a.label)}</span>)}</div><p className="matrix-help">{tr("Color widths show action frequencies; a single color means a pure strategy. OUT means excluded from the input range, not 100% fold. \u00D7 means all combos are blocked by the board. C counts computed exact combos. Class averages use the conditional range weights at this decision.")}</p>
        </div><aside className="hand-strategy-detail" aria-label={tr("Selected hand strategy")}><div className="selected-class-heading"><div><span className="eyebrow">{tr("SELECTED HAND")}</span><h3>{d(selected.label)}</h3></div><span>{d(selectedKind)}<small>{d(detail?.rows.length ?? 0)}{tr(" solved / ")}{d(selected.available.length)}{tr(" possible combos")}</small></span></div>
          <label className="solve-field combo-select"><span>{tr("Card combination")}</span><select aria-label={tr("Card combination")} value={selectedCombo} onChange={e => setCombo(e.target.value)}><option value="all">{tr("Weighted class average")}</option>{d(rows.map(row => <option key={row.hand} value={row.hand}>{d(row.hand)}</option>))}</select></label><span className="mix-source">{d(detail ? 'COMPUTED STRATEGY' : 'STRATEGY UNAVAILABLE')}</span>
          <div className="frequency-list">{actions.map(action => { const value = detail?.actions.find(a => a.id === action.id); return <div className="frequency-row" key={action.id}><div><span><i style={{ background: action.color }}/>{d(action.label)}</span><strong>{d(value ? percent(value.frequency) : '—')}</strong></div><div className="frequency-track"><span style={{ width: value ? percent(value.frequency) : '0%', background: action.color }}/></div><span className="action-ev">{tr("EV ")}{d(value ? evAmount(value.ev) : '—')}{` ${evLabel}`}</span></div>; })}</div>
          <div className="strategy-ev"><span>{tr("Strategy EV")}</span><strong>{d(detail ? evAmount(detail.strategyEv) : '—')}{` ${evLabel}`}</strong></div><p className="matrix-help">{d(evDescription ?? 'BB EV is centered on half the starting pot. The relative action values determine the preferred strategy.')}</p>
          {d(heroClass && heroClass !== selection && <button className="secondary back-to-hero" onClick={() => { setSelection(heroClass); setCombo(heroCards.join('')); }}>{tr("Back to hero hand")}</button>)}
        </aside></div>
      </section>
    </div>;
}

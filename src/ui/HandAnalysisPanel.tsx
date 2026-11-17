import { tr, d } from './i18n';
import { useEffect, useMemo, useState } from 'react';
import type { Hand } from '../domain/types';
import { isDecision } from '../domain/types';
import { replay } from '../domain/replay';
import { analysisCursor, analysisKey, configureHand, demoAnalysis, pathKey, replayPath, riverRoot } from '../analysis/hand-analysis';
import type { AnalysisView, HandAnalysisQueue } from '../analysis/queue';
import type { SolveForm } from './solve-conditions';
import { StrategyResult } from './StrategyResult';
import './hand-analysis.css';
interface Props {
    hand: Hand;
    cursor: number;
    view?: AnalysisView;
    queue: HandAnalysisQueue;
    onJump: (cursor: number) => void;
    onOpenSolver: (form: SolveForm) => void;
}
export function HandAnalysisPanel({ hand, cursor, view, queue, onJump, onOpenSolver }: Props) {
    const eligibility = useMemo(() => riverRoot(hand), [hand]);
    const preset = useMemo(() => demoAnalysis(hand), [hand]);
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState<SolveForm | null>(view?.record.form ?? preset?.form ?? eligibility.root?.form ?? null);
    const [saveError, setSaveError] = useState('');
    useEffect(() => { if (!editing)
        setDraft(view?.record.form ?? preset?.form ?? eligibility.root?.form ?? null); }, [view?.key, editing, preset, eligibility]);
    const proposed = useMemo(() => {
        if (!draft || !eligibility.root)
            return { record: null, key: '', error: '' };
        try {
            const record = configureHand(hand, draft);
            return { record, key: analysisKey(record), error: '' };
        }
        catch (error) {
            return { record: null, key: '', error: error instanceof Error ? error.message : String(error) };
        }
    }, [hand, draft, eligibility]);
    useEffect(() => {
        if (!editing || !proposed.record)
            return;
        const timer = setTimeout(() => { setSaveError(''); void queue.configure(hand, proposed.record!).catch(e => setSaveError(String(e))); }, 500);
        return () => clearTimeout(timer);
    }, [editing, proposed.key, hand, queue]);
    if (!eligibility.root)
        return <section className="hand-analysis-status" aria-label={tr("Hand analysis")}><span className="eyebrow">{tr("ANALYSIS COVERAGE")}</span><h3>{tr("No supported river decision in this hand")}</h3><p>{d(eligibility.reason)}</p><p>{tr('Use full-session analysis for earlier streets and multiway estimates.')}</p></section>;
    const root = eligibility.root;
    const atRiver = cursor >= root.cursor;
    const matches = !!view && (!editing || proposed.key === view.key);
    const query = view ? replayPath(hand, view.record, cursor) : { path: [], error: '' };
    const result = matches ? view?.record.result : undefined;
    const progress = matches ? view?.progress : undefined;
    const node = result?.nodes[pathKey(query.path)];
    const current = result ? { ...result.summary, node: node ?? null, nodeError: result.errors[pathKey(query.path)] ?? null } : progress;
    const snapshot = current ? { ...current, handContext: { handId: hand.id, rootCursor: root.cursor, rangeOrigin: view?.record.origin, actors: root.actors } } : undefined;
    const pending = matches && !!view && ['queued', 'running'].includes(view.status);
    const phase = result?.summary.phase;
    const label = !matches ? 'Conditions changed · waiting to compute' : view?.status === 'queued' ? 'Queued for analysis' : view?.status === 'running' ? 'Computing this hand' : view?.status === 'cancelled' ? 'Analysis stopped' : view?.status === 'error' ? 'Analysis needs attention' : result && Object.keys(result.errors).length ? 'Computed · some recorded decisions outside tree' : phase === 'target-reached' ? 'Solved · accuracy target reached' : 'Computed · budget reached, partial result';
    const analysisError = saveError || (matches ? view?.error : '') || '';
    const currentPlayer = snapshot?.node?.player ?? -1;
    const heroCards = currentPlayer >= 0 && root.actors[currentPlayer] === hand.hero ? replay(hand, cursor).players.find(p => p.name === hand.hero)?.cards ?? [] : [];
    function change(field: keyof SolveForm, value: string) { setDraft(f => f ? { ...f, [field]: value } : f); }
    const begin = () => { onJump(analysisCursor(hand)); setEditing(true); };
    const decisions = hand.events.flatMap((e, i) => i >= root.cursor && isDecision(e) ? [i] : []);
    const previousDecision = decisions.filter(i => i < cursor).at(-1), nextDecision = decisions.find(i => i > cursor);
    return <div className="hand-analysis" aria-label={tr("Hand analysis")}>
    <div className="hand-analysis-status"><div><span className="eyebrow">{tr("ATTACHED HAND ANALYSIS \u00B7 BB EV")}</span><h3>{d(view?label:'Configure this river study')}</h3><p>{d(view?.record.origin==='demo-study-ranges'?'Demo study assumption: ALL vs ALL, uniform over board-compatible combos.':'Set both players’ ranges at the river start. These are study assumptions, not ranges supplied by the hand history.')}</p><p>{tr("ICM and bounty value are excluded from this chip-EV study.")}</p></div><div className="hand-analysis-actions"><button className="secondary" onClick={begin}>{tr(view?'Edit analysis conditions':'Configure and analyse river')}</button>{view&&<button className="secondary" onClick={()=>onOpenSolver(view.record.form)}>{tr('Open in river solver')}</button>}</div></div>
    {editing&&draft&&<section className="hand-range-form"><p>{tr('Recorded board, pot and stacks stay tied to this hand. Valid range or sizing edits automatically queue a fresh solve.')}</p><div className="solve-two"><label className="solve-field"><span>{d(`OOP range · ${root.actors[0]}`)}</span><textarea aria-label={tr('OOP range')} value={draft.oopRange} onChange={e=>change('oopRange',e.target.value)}/></label><label className="solve-field"><span>{d(`IP range · ${root.actors[1]}`)}</span><textarea aria-label={tr('IP range')} value={draft.ipRange} onChange={e=>change('ipRange',e.target.value)}/></label></div><label className="solve-field"><span>{tr('Bet sizes (% of pot)')}</span><input value={draft.betSizes} onChange={e=>change('betSizes',e.target.value)}/></label><button className="secondary" onClick={()=>setDraft(f=>f?{...f,oopRange:'ALL',ipRange:'ALL'}:f)}>{tr('Use ALL vs ALL study assumption')}</button><button className="secondary" onClick={()=>setEditing(false)}>{tr('Close conditions')}</button>{proposed.error&&<p role="alert">{d(proposed.error)}</p>}</section>}
    {analysisError&&<p role="alert">{d(analysisError)}</p>}
    {pending&&<div className="hand-analysis-status" role="status">{d(label)}<button className="secondary" onClick={()=>void queue.cancel(hand.id)}>{tr('Stop')}</button></div>}
    <nav className="hand-recorded-controls"><button className="secondary" disabled={previousDecision===undefined} onClick={()=>onJump(previousDecision!)}>{tr('← Previous decision')}</button><button className="secondary" onClick={()=>onJump(root.cursor)}>{tr('River start')}</button><button className="secondary" disabled={nextDecision===undefined} onClick={()=>onJump(nextDecision!)}>{tr('Next decision →')}</button></nav>
    {!atRiver?<div className="hand-analysis-status"><p>{tr('This analysis starts on the river. Jump to the analysed river decision to view it.')}</p><button className="secondary" onClick={()=>onJump(analysisCursor(hand))}>{tr('Go to decision')}</button></div>:<StrategyResult bigBlind={Number(root.form.bigBlind)} snapshot={snapshot} board={root.form.board.split(' ')} path={query.path} onNavigate={()=>{}} label={label} pending={pending} error={query.error||analysisError} recordedOnly heroCards={heroCards} actorNames={root.actors} status={view?.status} idPrefix="hand"/>}
  </div>;
}

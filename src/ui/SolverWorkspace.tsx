import { tr, d } from './i18n';
import { useMemo, useState } from 'react';
import { RotateCcw, Settings2, Square } from 'lucide-react';
import { DEFAULT_FORM, SMALL_FORM, POLARIZED_FORM } from './solve-conditions';
import type { SolveForm } from './solve-conditions';
import { toBbSolveForm,parseBbSolveForm,BB_ACCOUNTING_UNITS } from './bb-solve-conditions';
import type { BbSolveForm } from './bb-solve-conditions';
import { useRiverSolve } from './useRiverSolve';
import { StrategyResult } from './StrategyResult';
import './strategy.css';
import './solver.css';
const phaseLabels = { running: 'Computing strategy', 'target-reached': 'Accuracy target reached', 'iteration-budget': 'Iteration budget reached', 'time-budget': '30-second budget reached', 'resource-limit': 'Resource limit reached' };
export function SolverWorkspace({ initialForm = DEFAULT_FORM, active = true }: {
    initialForm?: SolveForm;
    active?: boolean;
}) {
    const [form, setForm] = useState<BbSolveForm>(()=>toBbSolveForm(initialForm));
    const [automatic, setAutomatic] = useState(true);
    const parsed = useMemo(() => { try {
        return { request: parseBbSolveForm(form), error: '' };
    }
    catch (e) {
        return { request: null, error: e instanceof Error ? e.message : String(e) };
    } }, [form]);
    const key = JSON.stringify(parsed.request);
    const [navigation, setNavigation] = useState({ key, path: [] as string[] });
    const path = navigation.key === key ? navigation.path : [];
    const solve = useRiverSolve(parsed.request, automatic, path, active);
    const snapshot = solve.snapshot;
    const pending = solve.status === 'running' || (solve.status === 'waiting' && automatic && !!parsed.request);
    const canInspect = solve.status !== 'cancelled' || !!snapshot;
    const label = parsed.error ? 'Check the conditions' : solve.error ? 'Unable to solve' : solve.status === 'cancelled' ? 'Stopped · partial result' : snapshot ? phaseLabels[snapshot.phase] : automatic ? 'Waiting to compute' : 'Ready to compute';
    function update(field: keyof BbSolveForm, value: string) { setForm(f => ({ ...f, [field]: value })); }
    function navigate(next: string[]) { setNavigation({ key, path: next }); }
    const field = (name: keyof BbSolveForm, title: string, type = 'text') => <label className="solve-field"><span>{tr(title)}</span><input type={type} min={type === 'number' ? name === 'targetPercent' ? 0 : 0.001 : undefined} step={name === 'targetPercent' ? 0.1 : type==='number'?0.001:undefined} max={name === 'targetPercent' ? 10 : undefined} value={form[name]} onChange={e => update(name, e.target.value)} spellCheck={false}/></label>;
    return <>
    <div className="page-heading"><div><p className="eyebrow">{tr("FROM CONDITIONS TO A STRATEGY")}</p><h1>{tr("River solver")}</h1><p className="page-subtitle">{tr("Set the spot. Compute the mix. Explore the next decision.")}</p></div><span className="session-mode"><span />{tr("HEADS-UP \u00B7 BB EV")}</span></div>
    <div className="solve-layout">
      <section className="solve-conditions" aria-labelledby="conditions-heading">
        <div className="solve-section-title"><Settings2 size={17}/><h2 id="conditions-heading">{tr("Conditions")}</h2></div>
        <label className="solve-field"><span>{tr("Load a starting example")}</span><select aria-label={tr("Starting example")} defaultValue="default" onChange={e => { if (e.target.value) {
        setForm(toBbSolveForm(e.target.value === 'polarized' ? POLARIZED_FORM : e.target.value === 'small' ? SMALL_FORM : DEFAULT_FORM));
        navigate([]);
    } }}><option value="default">{tr("Full range \u00B7 all 169 classes")}</option><option value="small">{tr("Small range benchmark")}</option><option value="polarized">{tr("Polarized river benchmark")}</option></select></label>
        {field('board','River board')}
        {field('pot','Starting pot (BB)','number')}
        <div className="solve-two">{field('oopStack','OOP stack (BB)','number')}{field('ipStack','IP stack (BB)','number')}</div>
        <p className="solve-hint">{tr("All amounts are in BB, before river betting. Minimum bet: 1 BB. OOP acts first; IP has position.")}</p>
        <p className="solve-hint">{tr('Custom studies use 0.001 BB steps. Imported spots opened here are rounded to that precision; session analysis keeps their actual chip granularity.')}</p>
        <label className="solve-field"><span>{tr("OOP range")}</span><textarea aria-label={tr("OOP range")} value={form.oopRange} onChange={e => update('oopRange', e.target.value)} spellCheck={false} rows={3}/></label>
        <label className="solve-field"><span>{tr("IP range")}</span><textarea aria-label={tr("IP range")} value={form.ipRange} onChange={e => update('ipRange', e.target.value)} spellCheck={false} rows={3}/></label>
        <p className="solve-hint">{tr("Use ALL for every hand, or enter AsKs, AKs, QQ, AKo:0.5. Weights apply per combo. Board blockers are removed. ALL is a uniform river study range, not a range inferred from earlier play.")}</p>
        {field('betSizes','Bet sizes (% of pot)')}
        <div className="solve-two"><label className="solve-field"><span>{tr("Bet / raise cap")}</span><select aria-label={tr("Bet / raise cap")} value={form.aggressions} onChange={e => update('aggressions', e.target.value)}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label className="solve-field"><span>{tr("Iteration budget")}</span><select aria-label={tr("Iteration budget")} value={form.iterations} onChange={e => update('iterations', e.target.value)}><option value="3000">{tr("Quick \u00B7 3,000")}</option><option value="10000">{tr("Standard \u00B7 10,000")}</option><option value="50000">{tr("Deep \u00B7 50,000")}</option></select></label></div>
        {field('targetPercent','Accuracy target (% of pot)','number')}
        <p className="solve-hint">{tr("Minimum raises and all-in sizes are included. The cap limits this betting tree. Solves stop at the target, iteration budget, or 30 seconds.")}</p>
        <label className="solve-auto"><input type="checkbox" checked={automatic} onChange={e => setAutomatic(e.target.checked)}/><span>{tr("Compute automatically after edits")}</span></label>
        <div className="solve-buttons"><button className="primary" disabled={!parsed.request} onClick={solve.run}><RotateCcw size={14}/>{tr(pending?'Restart solve':'Compute strategy')}</button><button className="secondary" disabled={!pending} onClick={solve.cancel}><Square size={12}/>{tr("Stop")}</button></div>
        <p className="solve-hint">{tr("Runs locally in a background worker. This workspace solves heads-up river chip EV. Multiway, earlier streets, ICM, and bounty strategies are still in development.")}</p>
      </section>
      <StrategyResult bigBlind={BB_ACCOUNTING_UNITS} board={parsed.request?.specification.board ?? []} snapshot={snapshot} path={path} onNavigate={navigate} label={label} pending={pending} error={parsed.error || solve.error} canInspect={canInspect} canInspectPath={solve.canInspectPath} inspectionNotice={solve.inspectionLimited?tr('Stored result: inspect cached nodes, or compute again to explore additional decisions.'):''} status={solve.status}/>
    </div>
  </>;
}

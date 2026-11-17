import { tr, d } from './i18n';
import { useMemo } from 'react';
import type { Hand } from '../domain/types';
import { isDecision } from '../domain/types';
import { replay } from '../domain/replay';
import { compileDecisions } from '../analysis/session-model';
import type { SessionJob } from '../analysis/session-contract';
import { StrategyResult } from './StrategyResult';
import { handBlindLevel } from '../domain/blinds';
import { bb } from './bb-units';
import type { AnalysisObjective } from '../analysis/objective';
import { CHIP_EV } from '../analysis/objective';
import { TrainingCheckpointStatus } from './TrainingCheckpointStatus';
import './hand-analysis.css';
export function SessionAnalysisPanel({ hand, cursor, job, available, error, onJump, onCancel, onRetry, onPrioritize, objective=CHIP_EV }: {
    hand: Hand;
    objective?:AnalysisObjective;
    onPrioritize?:()=>void;
    cursor: number;
    job?: SessionJob;
    available: boolean;
    error: string;
    onJump: (cursor: number) => void;
    onCancel: () => void;
    onRetry: () => void;
}) {
    const compiled = useMemo(() => compileDecisions(hand), [hand]);
    const decisions = compiled.decisions, model = decisions.find(d => d.cursor === cursor), result = job?.results[String(cursor)];
    const previous = decisions.filter(d => d.cursor < cursor).at(-1), next = decisions.find(d => d.cursor > cursor);
    const completed = Object.keys(job?.results ?? {}).length;
    const state = replay(hand, cursor);
    const level=handBlindLevel(hand),bigBlind=model?.config.bigBlind??level.bigBlind;
    const evUnits=objective.kind==='icm'?{divisor:100,label:objective.currency}:{divisor:bigBlind,label:'BB'};
    const evAmount=(value:number)=>(value/evUnits.divisor).toLocaleString('en-US',{maximumFractionDigits:evUnits.label==='BB'?3:2});
    const nearest = decisions.find(d => d.cursor >= cursor) ?? decisions.at(-1);
    const snapshot = result ? { ...result, specification: { board: result.model.board, pot: result.node.pot, stacks: [...result.model.data.remaining] }, iterations: result.exact?.iterations??result.episodes, settings:job?.settings, objective:job?.objective??objective, handContext: { handId: hand.id, cursor, street: result.model.street }, diagnostics: { equilibriumQuality: result.equilibriumQuality, standardError: result.maxStandardError, continuationFallbackRate: result.continuationFallbackRate } } : undefined;
    const heroCards = result && result.model.actors[result.model.actor] === hand.hero ? state.players.find(p => p.name === hand.hero)?.cards ?? [] : [];
    const issue = job?.issues.find(i => i.cursor === cursor) ?? compiled.issues.find(i => i.cursor === cursor);
    return <div className="hand-analysis session-analysis" aria-label={tr("Full-session analysis")}>
    <section className="hand-analysis-status"><span className="eyebrow">{tr("PREFLOP \u00B7 FLOP \u00B7 TURN \u00B7 RIVER")}</span><h3>{tr("Full-session analysis")}</h3><p>{tr("Every recorded betting decision is queued automatically. Starting ranges are uniform preflop and updated after each observed action. Later cards and showdown hands are not used to solve earlier decisions.")}</p><p>{tr(objective.kind==='chip-ev'?'BB EV model. ICM and bounty valuation are not included. Earlier streets and multiway decisions use sampled card abstraction; equilibrium accuracy is unmeasured.':'ICM estimates use the configured field, remaining payouts and immediate bounty profile. Strategy accuracy remains unmeasured. Pot, stack and action sizes stay in BB; EV is in the selected currency.')}</p>
      <div className="session-job-status" role="status"><strong>{d(!available?(job?'Saved results · local solver offline':'Local solver offline'):job?`${completed} / ${job.totalDecisions} decisions computed · ${job.state}`:'Queued for local analysis')}</strong><span>{d(job?.progress ?? '')}</span>{job&&['queued','running'].includes(job.state)&&<button className="secondary" disabled={!available} onClick={onCancel}>{tr('Stop analysis')}</button>}{job&&['cancelled','error'].includes(job.state)&&<button className="secondary" disabled={!available} onClick={onRetry}>{tr('Resume analysis')}</button>}</div>
      {!available&&<p>{tr('Start the local solver with npm run start, then open http://127.0.0.1:4173/.')}</p>}
      {job&&<TrainingCheckpointStatus job={job}/>}
      {job?.state==='queued'&&onPrioritize&&<button className="secondary" onClick={onPrioritize}>{tr('Prioritize this hand')}</button>}
      {job?.state==='queued'&&<p>{tr('The local solver analyses one hand at a time. This hand will start automatically when earlier jobs finish.')}</p>}
      {(error||job?.error||issue)&&<p role="alert">{d(error||job?.error||issue?.error)}</p>}
      {job?.events?.length ? <details><summary>{tr('Job history')}</summary>{job.events.map((e,i)=><p key={i}>{e.at.slice(11,19)} · {tr(e.message)}</p>)}</details>:null}
      {job?.issues.length ? <details><summary>{tr('Coverage issues')}</summary>{job.issues.map((i,n)=><p key={n}>{d(`${i.street} · ${i.error}`)}</p>)}</details>:null}
    </section>
    <nav className="session-streets" aria-label={tr("Analysis street coverage")}>{(['preflop','flop','turn','river']as const).map(street=>{const nodes=decisions.filter(d=>d.street===street),done=nodes.filter(d=>job?.results[String(d.cursor)]).length;return <button key={street} className={model?.street===street?'current':''} disabled={!nodes.length} onClick={()=>onJump(nodes.find(d=>d.actors[d.actor]===hand.hero)?.cursor??nodes[0].cursor)}><strong>{tr(street)}</strong><span>{nodes.length?`${done} / ${nodes.length}`:tr('No decision')}</span></button>;})}</nav>
    <nav className="hand-recorded-controls" aria-label={tr("Analysed session decisions")}><button className="secondary" disabled={!previous} onClick={() => onJump(previous!.cursor)}>{tr("\u2190 Previous decision")}</button><span>{model?d(`${model.actors[model.actor]} · ${model.street}`):tr('Recorded event')}</span><button className="secondary" disabled={!next} onClick={() => onJump(next!.cursor)}>{tr("Next decision \u2192")}</button></nav>
    {!model ? <div className="hand-analysis-status"><p>{tr('This event has no betting decision to analyse.')}</p>{nearest&&<button className="secondary" onClick={()=>onJump(nearest.cursor)}>{tr('Go to decision')}</button>}</div> : <>
      {result&&<section className="sample-diagnostics"><h4>{tr(result.engine==='range-vector-ts-cfr-v1'?'Exact heads-up river model':'Sampled multi-street estimate')}</h4>{result.exact ? <p>{d(`Finite-tree exploitability: ${bb(result.exact.exploitability,bigBlind)} BB · ${result.exact.iterations.toLocaleString()} iterations`)}</p> : <><p>{d(`${result.episodes.toLocaleString()} sampled episodes · ${result.informationSets.toLocaleString()} information sets`)}</p><p>{tr('Training passes')}: {result.passes.toFixed(1)} · {tr(result.phase)}</p><p>{d(`${result.samplesPerAction} evaluation rollouts per action · ${result.minEffectiveSamples.toFixed(1)} minimum effective samples`)}</p><p>{tr('Maximum action EV standard error')}: {result.maxStandardError==null?'—':evAmount(result.maxStandardError)} {evUnits.label} · {tr('continuation fallback')}: {(result.continuationFallbackRate*100).toFixed(1)}%</p><p>{tr('Sampling error does not measure strategy accuracy. Unvisited future information sets use a uniform continuation policy. No full-game exploitability guarantee is available.')}</p>{model.street==='preflop'&&<p>{tr('Preflop combos share their hand-class policy and action-EV estimates.')}</p>}</>}{result.exact&&<p>{tr('Exact river evaluation conditions on propagated live-player ranges. Folded-card bunching is not included in this two-player river tree.')}</p>}</section>}
      {result?.utility&&<details className="valuation-assumptions"><summary>{tr('Valuation assumptions')} · {tr(result.utility.method)}</summary>{result.utility.assumptions.map(a=><p key={a}>{tr(a)}</p>)}</details>}
      <StrategyResult evUnits={evUnits} bigBlind={bigBlind} key={`${hand.id}:${cursor}`} snapshot={snapshot} board={model.board} path={[]} onNavigate={()=>{}} label={job?.state??'waiting'} pending={!result&&!!job&&['queued','running'].includes(job.state)} error={issue?.error??''} hideQuality recordedOnly heroCards={heroCards} nodeTitle={`${model.actors[model.actor]} · ${model.street}`} playersDescription={`Pot ${bb(state.pot,bigBlind)} BB · ${model.data.folded.filter(f=>!f).length} players remaining in hand`} evDescription={objective.kind==='chip-ev'?'BB EV is net change from this hand’s starting stack, including prior investment, divided by this hand’s big blind. It is not tournament prize equity.':'EV is the change in ICM prize equity plus modeled immediate bounty cash, relative to the start of this hand. Future bounty value is excluded.'} idPrefix="session"/>
    </>}
  </div>;
}

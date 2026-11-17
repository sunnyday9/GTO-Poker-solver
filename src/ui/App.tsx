import { tr, d } from './i18n';
import type { PracticeLessonRequest } from '../practice/coaching';
import { useLocale } from './i18n';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent, CSSProperties, DragEvent } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, Bookmark, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Database, Diamond, FileText, Flag, FolderOpen, LockKeyhole, MoreHorizontal, Play, Search, Settings2, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { DEMO_TEXT } from '../demo';
import { isDecision, type Annotation, type Hand, type ImportProblem, type ParsedImport } from '../domain/types';
import { heroNet, positionLabel, replay } from '../domain/replay';
import { deleteHand, loadLibrary, loadSource, saveAnnotation, saveImport, loadHandAnalyses, saveHandAnalysis } from '../storage';
import { HandAnalysisPanel } from './HandAnalysisPanel';
import { SolverWorkspace } from './SolverWorkspace';
import { DecisionReviewReport } from './DecisionReviewReport';
import { SessionAnalysisPanel } from './SessionAnalysisPanel';
import { TournamentStudySetup } from './TournamentStudySetup';
import { LibraryBackup } from './LibraryBackup';
import { SavedStudies } from './SavedStudies';
import { JobQueuePanel } from './JobQueuePanel';
import { SESSION_PROFILES, useSessionAnalysis } from './useSessionAnalysis';
import type { SolveForm } from './solve-conditions';
import { HandAnalysisQueue, browserAnalysisWorker } from '../analysis/queue';
import { handIdentity } from '../analysis/hand-analysis';
import { CHIP_EV } from '../analysis/objective';
import { handBlindLevel, toBigBlinds } from '../domain/blinds';
import { bb, signedBB, bbEventText } from './bb-units';
const number = (n: number) => new Intl.NumberFormat('en-US').format(n);
const GeneralSolverWorkspace = lazy(() => import('./GeneralSolverWorkspace').then(module => ({ default: module.GeneralSolverWorkspace })));
const PracticeWorkspace = lazy(() => import('./PracticeWorkspace').then(module => ({ default: module.PracticeWorkspace })));
const TutorialWorkspace = lazy(() => import('./AcademyWorkspace').then(module => ({ default: module.AcademyWorkspace })));
const symbols: Record<string, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };
function Card({ value, small = false }: {
    value?: string;
    small?: boolean;
}) {
    if (!value)
        return <span className={`playing-card back ${small ? 'small' : ''}`} aria-label={tr("Unknown private card")}><span>{tr("\u25C7")}</span></span>;
    const suit = value[1];
    return <span className={`playing-card suit-${suit} ${small ? 'small' : ''}`} aria-label={d(`${value[0] === 'T' ? '10' : value[0]} of ${{ s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' }[suit]}`)}>

    <b>{d(value[0] === 'T' ? '10' : value[0])}</b><span>{d(symbols[suit])}</span>

  </span>;
}
function download(name: string, content: string, type = 'text/plain') {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ReviewTable({ hand, cursor }: {
    hand: Hand;
    cursor: number;
}) {
    const state = useMemo(() => replay(hand, cursor), [hand, cursor]);
    const level=handBlindLevel(hand);
    const heroSeat = hand.players.find(p => p.name === hand.hero)?.seat ?? 1;
    return <div className="table-scene" data-capacity={hand.capacity} aria-label={d(`${hand.capacity}-max table, ${hand.players.length} seated players, ${state.street}`)}>

    <div className="felt"><div className="felt-inner"/><span className="felt-wordmark">{tr("RIVERLAB")}</span></div>

    <div className="board-area">

      <div className="pot-label">{tr("POT ")}<strong>{d(bb(state.pot,level.bigBlind))}</strong><span>{tr("BB")}</span></div>

      <div className="board-cards" aria-label={tr("Community cards")}>{d(Array.from({ length: 5 }, (_, i) => <div className="board-slot" key={i}>{d(state.board[i] ? <Card value={state.board[i]}/> : <span className="empty-card" aria-label={tr("Not dealt yet")}/>)}</div>))}</div>

      <span className="street-label">{d(state.street)}</span>

    </div>

    {d(Array.from({ length: hand.capacity }, (_, i) => {
            const seat = i + 1, player = state.players.find(p => p.seat === seat);
            const angle = (seat - heroSeat) / hand.capacity * Math.PI * 2;
            const style = { '--seat-x': `${50 - Math.sin(angle) * 43}%`, '--seat-y': `${50 + Math.cos(angle) * 34}%` } as CSSProperties;
            if (!player)
                return <div className="seat empty-seat" style={style} key={seat}><span>{tr("Seat ")}{d(seat)}</span><small>{tr("Empty")}</small></div>;
            const hero = player.name === hand.hero, active = state.lastEvent?.player === player.name;
            return <div className={`seat ${hero ? 'hero-seat' : ''} ${player.folded ? 'folded' : ''} ${active ? 'acting' : ''}`} style={style} key={seat}>

        <div className="seat-cards"><Card value={player.cards[0]} small/><Card value={player.cards[1]} small/></div>

        <div className="seat-body"><span className="seat-position">{d(positionLabel(hand, seat))}{d(seat === hand.button && <b className="dealer" aria-label={tr("Dealer button")}>{tr("D")}</b>)}</span>

          <strong>{d(hero ? 'You · ' : '')}{player.name}</strong><span className="seat-stack">{d(bb(player.stack,level.bigBlind))}<small>{tr(" BB")}</small></span></div>

        <span className="seat-action">{d(player.folded ? 'Folded' : player.stack === 0 ? 'All-in' : player.lastAction?bbEventText(hand.events.slice(0,cursor).findLast(e=>e.player===player.name&&!['deal','show','street'].includes(e.kind)),level.bigBlind).replace(`${player.name}: `,''):' ')}</span>

      </div>;
        }))}

  </div>;
}
export function App() {
    const { locale, toggleLocale } = useLocale();
    const [backupOpen,setBackupOpen]=useState(false);
    const [analysisMode, setAnalysisMode] = useState<'session' | 'river'>('session');
    const [analysisQueue] = useState(() => new HandAnalysisQueue(browserAnalysisWorker, saveHandAnalysis));
    const analyses = useSyncExternalStore(analysisQueue.subscribe, analysisQueue.getSnapshot, analysisQueue.getSnapshot);
    const analysisByHand = useMemo(() => new Map(analyses.map(v => [v.record.handId, v])), [analyses]);
    const [workspace, setWorkspace] = useState<'solver' | 'general' | 'review' | 'tutorial' | 'practice'>('review');
    const [generalOpened, setGeneralOpened] = useState(false);
    const practiceLessonSequence=useRef(0);
    const [practiceLesson,setPracticeLesson]=useState<(PracticeLessonRequest&{sequence:number})>();
    const learning = workspace === 'tutorial';
    const practicing = workspace === 'practice';
    const isolated = learning || practicing;
    const [practiceOpened, setPracticeOpened] = useState(false);
    useEffect(() => { if (practicing) setPracticeOpened(true); }, [practicing]);
    useEffect(() => { if (workspace === 'general') setGeneralOpened(true); }, [workspace]);
    const lastStudyWorkspace = useRef<'solver' | 'review'>('review');
    const [tutorialOpened, setTutorialOpened] = useState(false);
    useEffect(() => { if (workspace === 'tutorial') setTutorialOpened(true); else if (workspace === 'solver' || workspace === 'review') lastStudyWorkspace.current = workspace; }, [workspace]);
    const [solverSeed, setSolverSeed] = useState<{
        form?: SolveForm;
        version: number;
    }>({ version: 0 });
    const [hands, setHands] = useState<Hand[]>([]), [annotations, setAnnotations] = useState<Annotation[]>([]);
    const requestedReview=useRef<{handId:string;cursor:number}|null>(null);
    const [selectedId, setSelectedId] = useState(''), [requestedCursor, setCursor] = useState(0);
    const sessionAnalysis = useSessionAnalysis(hands,selectedId);
    const [search, setSearch] = useState(''), [capacity, setCapacity] = useState('all'), [bookmarksOnly, setBookmarksOnly] = useState(false);
    const [listPage, setListPage] = useState(0);
    const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [dragging, setDragging] = useState(false);
    const [message, setMessage] = useState(''), [failure, setFailure] = useState('');
    const [problems, setProblems] = useState<ImportProblem[]>([]), [showProblems, setShowProblems] = useState(false);
    const [tab, setTab] = useState<'strategy' | 'replay' | 'source'>('strategy'), [panel, setPanel] = useState<'review' | 'notes'>('review');
    const [note, setNote] = useState(''), [confirmDelete, setConfirmDelete] = useState(false), [help, setHelp] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const workerRef = useRef<{
        worker: Worker;
        cancel: () => void;
    } | null>(null);
    const tableHeader = useRef<HTMLHeadingElement>(null);
    const selected = hands.find(h => h.id === selectedId);
    const selectedObjective=selected?sessionAnalysis.objectiveFor(selected):CHIP_EV;
    const selectedLevel=selected?handBlindLevel(selected):null;
    const cursor = Math.min(requestedCursor, selected?.events.length ?? 0);
    const annotation = annotations.find(a => a.handId === selectedId);
    const state = useMemo(() => selected ? replay(selected, cursor) : null, [selected, cursor]);
    const visible = useMemo(() => hands.filter(h => (capacity === 'all' || String(h.capacity) === capacity)
        && (!bookmarksOnly || annotations.some(a => a.handId === h.id && a.bookmarked))
        && `${h.id} ${h.tournamentId} ${h.title} ${h.events.find(e => e.kind === 'deal')?.cards?.join(' ')}`.toLowerCase().includes(search.toLowerCase())), [hands, capacity, bookmarksOnly, annotations, search]);
    const nets = useMemo(() => new Map(hands.map(h => [h.id, heroNet(h)])), [hands]);
    const demoOnly = hands.length > 0 && hands.every(h => h.demo);
    const hasDemo = hands.some(h => h.demo);
    const pagedHands = visible.slice(listPage * 50, (listPage + 1) * 50);
    const userHands = hands.filter(h => !h.demo);
    const totalNet = userHands.reduce((sum, h) => sum + toBigBlinds(nets.get(h.id) ?? 0,handBlindLevel(h).bigBlind), 0);
    async function refresh() {
        const [data, storedAnalyses] = await Promise.all([loadLibrary(), loadHandAnalyses()]);
        data.hands.sort((a, b) => b.timestampLocal.localeCompare(a.timestampLocal) || b.id.localeCompare(a.id));
        for (const view of analysisQueue.getSnapshot())
            if (!data.hands.some(h => h.id === view.record.handId && handIdentity(h) === view.record.handIdentity))
                await analysisQueue.remove(view.record.handId);
        for (const record of storedAnalyses) {
            const hand = data.hands.find(h => h.id === record.handId && handIdentity(h) === record.handIdentity);
            if (hand && !analysisQueue.getSnapshot().some(v => v.record.handId === hand.id)) {
                try {
                    await analysisQueue.configure(hand, record, true);
                }
                catch (error) {
                    setFailure(`Could not restore analysis: ${error instanceof Error ? error.message : String(error)}`);
                }
            }
        }
        setHands(data.hands);
        setAnnotations(data.annotations);
        setSelectedId(previous => data.hands.some(h => h.id === previous) ? previous : data.hands[0]?.id ?? '');
    }
    useEffect(() => { refresh().catch(e => setFailure(`Could not open local storage: ${e.message}`)).finally(() => setLoading(false)); return () => { workerRef.current?.cancel(); analysisQueue.pause(); }; }, []);
    useEffect(() => {
        if (analysisMode === 'river')
            analysisQueue.resume();
        else
            analysisQueue.pause();
    }, [analysisMode, analysisQueue]);
    useEffect(() => { setListPage(0); }, [search, capacity, bookmarksOnly, hands.length]);
    useEffect(() => {
        if (selected) {
            const first = selected.events.findIndex(e => isDecision(e) && e.player === selected.hero);
            setCursor(requestedReview.current?.handId===selected.id?requestedReview.current.cursor:first >= 0 ? first : Math.max(0, selected.events.findIndex(isDecision)));
            requestedReview.current=null;
            setNote(annotations.find(a => a.handId === selected.id)?.note ?? '');
        }
        setConfirmDelete(false);
        setTab('strategy');
        // Reset only when switching hands; saving an annotation must not reset replay progress.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedId]);
    useEffect(() => {
        const close = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setHelp(false);
                setConfirmDelete(false);
                setShowProblems(false);
            }
        };
        document.addEventListener('keydown', close);
        return () => document.removeEventListener('keydown', close);
    }, []);
    useEffect(() => {
        if (!help && !showProblems && !confirmDelete)
            return;
        const previous = document.activeElement as HTMLElement | null;
        const dialog = document.querySelector<HTMLElement>('.modal');
        const trap = (event: KeyboardEvent) => {
            if (event.key !== 'Tab' || !dialog)
                return;
            const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, textarea, [tabindex="0"]')];
            const first = focusable[0], last = focusable.at(-1);
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
            }
            else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
            }
        };
        document.addEventListener('keydown', trap);
        return () => { document.removeEventListener('keydown', trap); previous?.focus(); };
    }, [help, showProblems, confirmDelete]);
    async function runImport(files: File[], demo = false) {
        if (busy)
            return;
        setBusy(true);
        setFailure('');
        setMessage('Reading and checking your histories…');
        try {
            const parsed = await new Promise<ParsedImport>((resolve, reject) => {
                const worker = new Worker(new URL('../import-worker.ts', import.meta.url), { type: 'module' });
                const done = () => { clearTimeout(timeout); worker.terminate(); workerRef.current = null; };
                const timeout = setTimeout(() => { done(); reject(new Error('Import took too long. Try a smaller group of files.')); }, 90000);
                workerRef.current = { worker, cancel: () => { done(); reject(new Error('Import cancelled. Your existing library is unchanged.')); } };
                worker.onmessage = event => { done(); event.data.error ? reject(new Error(event.data.error)) : resolve(event.data.result); };
                worker.onerror = event => { done(); reject(new Error(event.message || 'The import worker could not read this file.')); };
                worker.postMessage({ files, demo });
            });
            const saved = await saveImport(parsed);
            const errors = [...parsed.problems, ...saved.conflicts];
            setProblems(errors);
            await refresh();
            setWorkspace('review');
            if (saved.added > 0) {
                setSearch('');
                setCapacity('all');
                setBookmarksOnly(false);
                setSelectedId(parsed.hands[0]?.id ?? '');
            }
            setMessage(`${saved.added} ${demo ? 'demo ' : ''}hand${saved.added === 1 ? '' : 's'} imported · ${saved.duplicates} duplicate${saved.duplicates === 1 ? '' : 's'} skipped${errors.length ? ` · ${errors.length} issue${errors.length === 1 ? '' : 's'}` : ''}.`);
            if (errors.length)
                setShowProblems(true);
        }
        catch (error) {
            setFailure(error instanceof Error ? error.message : String(error));
            setMessage('');
        }
        finally {
            setBusy(false);
        }
    }
    function onFiles(event: ChangeEvent<HTMLInputElement>) {
        if (event.target.files?.length)
            void runImport([...event.target.files]);
        event.target.value = '';
    }
    function drop(event: DragEvent) {
        event.preventDefault();
        setDragging(false);
        if (event.dataTransfer.files.length)
            void runImport([...event.dataTransfer.files]);
    }
    function selectHand(id: string) {
        setWorkspace('review');
        setSelectedId(id);
        const hand = hands.find(h => h.id === id);
        if (hand) {
            const first = hand.events.findIndex(e => isDecision(e) && e.player === hand.hero);
            setCursor(first >= 0 ? first : Math.max(0, hand.events.findIndex(isDecision)));
        }
        tableHeader.current?.focus({ preventScroll: true });
    }
    function configureRiver() {
        if (!selected)
            return;
        setAnalysisMode('session');
        setTab('strategy');
    }
    function openRiverSolver(form: SolveForm) {
        setSolverSeed(s => ({ form, version: s.version + 1 }));
        setWorkspace('solver');
    }
    function openReviewDecision(handId:string,cursor:number){
        setWorkspace('review');setAnalysisMode('session');setTab('strategy');
        if(handId===selectedId)setCursor(cursor);else{requestedReview.current={handId,cursor};setSelectedId(handId);}
        requestAnimationFrame(()=>{tableHeader.current?.scrollIntoView({block:'start'});tableHeader.current?.focus({preventScroll:true});});
    }
    async function annotate(changes: Partial<Annotation>) {
        if (!selected)
            return;
        const handId = selected.id;
        try {
            await saveAnnotation({ handId, ...changes });
            setAnnotations(previous => {
                const current = previous.find(a => a.handId === handId);
                const next: Annotation = {
                    handId,
                    bookmarked: changes.bookmarked ?? current?.bookmarked ?? annotation?.bookmarked ?? false,
                    note: changes.note ?? current?.note ?? annotation?.note ?? '',
                };
                return [...previous.filter(a => a.handId !== handId), next];
            });
        }
        catch (error) {
            setFailure(`Could not save your note: ${error instanceof Error ? error.message : error}`);
        }
    }
    async function exportSource() {
        if (!selected)
            return;
        try {
            const source = await loadSource(selected.sourceHash);
            download(source?.name.split('/').at(-1) ?? `${selected.id}.txt`, source?.text ?? selected.raw);
        }
        catch (error) {
            setFailure(String(error));
        }
    }

    async function removeSelected() {
        if (!selected)
            return;
        try {
            if(sessionAnalysis.available){
                const response=await fetch('/api/session-jobs/purge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handIdentity:handIdentity(selected)})});
                if(!response.ok)throw new Error('Could not remove the local solver cache. Try again when the local solver is available.');
            }
            await analysisQueue.remove(selected.id);
            await deleteHand(selected.id);
            setConfirmDelete(false);
            await refresh();
            setMessage('Hand and its saved analysis removed from your local library.');
        }
        catch (error) {
            setFailure(String(error));
        }
    }
    const nextDecision = selected?.events.findIndex((e, i) => i >= cursor && e.player === selected.hero && isDecision(e)) ?? -1;
    const nextEvent = selected?.events[cursor];
    const atHeroDecision = nextEvent?.player === selected?.hero && nextEvent && isDecision(nextEvent);
    const heroState = state?.players.find(p => p.name === selected?.hero);
    const callCost = heroState && state ? Math.min(heroState.stack, Math.max(...state.players.map(p => p.streetInvested)) - heroState.streetInvested) : 0;
    return <div className={`app ${isolated ? 'learning-app' : ''} ${dragging && !isolated ? 'dragging' : ''}`} onDragOver={event => { event.preventDefault(); if (!busy && !isolated)
        setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node))
        setDragging(false); }} onDrop={event => { if (isolated) { event.preventDefault(); setDragging(false); } else void drop(event); }}>

    <a className="skip-link" href="#workspace">{tr("Skip to workspace")}</a>

    <input ref={input} type="file" accept=".txt,.zip" multiple hidden onChange={onFiles} aria-label={tr("Import GGPoker history files")}/>

    <header className="topbar">

      <a className="brand" href="#" onClick={e => e.preventDefault()} aria-label={tr("Riverlab home")}><span className="brand-symbol"><Diamond size={22} strokeWidth={2.5}/></span><span>{tr("riverlab")}<span className="brand-dot">{tr(".")}</span></span></a>

      <nav className="area-switch" aria-label={tr('Application area')}><button aria-pressed={learning} onClick={() => setWorkspace('tutorial')}><BookOpen size={16} aria-hidden="true"/>{tr('Learn')}</button><button aria-pressed={!isolated} onClick={() => setWorkspace(lastStudyWorkspace.current)}><Settings2 size={16} aria-hidden="true"/>{tr('Study desk')}</button><button aria-pressed={practicing} onClick={() => setWorkspace('practice')}><Play size={16} aria-hidden="true"/>{locale === 'zh-CN' ? '决赛桌练习' : 'Practice'}</button></nav>
      <div className="topbar-title"><span className="vertical-rule"/>{practicing ? (locale === 'zh-CN' ? '决赛桌练习' : 'FINAL TABLE PRACTICE') : tr(learning ? 'LEARNING ACADEMY' : 'MTT STUDY DESK')}<span className="version-label">{tr("EARLY BUILD")}</span></div>

      <div className="topbar-actions"><button className="secondary language-switch" onClick={toggleLocale} aria-label={d(locale === "en" ? "Switch to Simplified Chinese" : "切换为英语")}>{d(locale === "en" ? "简体中文" : "English")}</button><span className="local-label"><LockKeyhole size={13}/>{tr(" Stored on this device")}</span>{!isolated && <><button className="icon-button" aria-label={tr("Import guide")} onClick={() => setHelp(true)}><CircleHelp size={19}/></button><button className="primary" onClick={() => input.current?.click()} disabled={busy}><Upload size={16}/>{d(busy ? 'Importing…' : 'Import histories')}</button></>}</div>

    </header>

    <div className={`shell ${isolated ? 'learning-shell' : ''}`}>

      {!isolated && <aside className="sidebar">

        <div className="workspace-label">{tr("WORKSPACE")}</div>

        <button className={`workspace-link ${workspace === 'general' ? 'sidebar-active' : ''}`} aria-current={workspace === 'general' ? 'page' : undefined} onClick={() => setWorkspace('general')}><Settings2 size={17}/><span>{locale==='zh-CN'?'全街求解器':'All-street solver'}</span></button>
        <button className={`workspace-link ${workspace === 'solver' ? 'sidebar-active' : ''}`} aria-current={workspace === 'solver' ? 'page' : undefined} onClick={() => setWorkspace('solver')}><Settings2 size={17}/><span>{tr("River solver")}</span></button>
    <button className={`workspace-link ${workspace === 'review' ? 'sidebar-active' : ''}`} aria-current={workspace === 'review' ? 'page' : undefined} onClick={() => setWorkspace('review')}><FolderOpen size={17}/><span>{tr("Session review")}</span><span className="count-pill">{d(hands.length)}</span></button>
    <button className="workspace-link" onClick={() => setWorkspace('tutorial')}><BookOpen size={17} aria-hidden="true"/><span>{tr('Interactive tutorial')}</span></button>

        <p className="sidebar-caption">{tr("Your hands. A clearer perspective.")}</p>

        <div className="sidebar-divider"/>

        <div className="section-label">{tr("HAND LIBRARY ")}<span>{d(hands.length)}</span></div>

        <label className="search-box"><Search size={15}/><input type="search" placeholder={tr("Find hand or tournament")} aria-label={tr("Search hands")} value={search} onChange={e => setSearch(e.target.value)}/></label>

        <div className="filters"><label><span className="sr-only">{tr("Table capacity")}</span><select value={capacity} onChange={e => setCapacity(e.target.value)}><option value="all">{tr("All table sizes")}</option><option value="6">{tr("6-max")}</option><option value="8">{tr("8-max")}</option><option value="9">{tr("9-max")}</option></select></label><button className={`filter-bookmark ${bookmarksOnly ? 'on' : ''}`} aria-label={tr("Show bookmarked hands only")} aria-pressed={bookmarksOnly} onClick={() => setBookmarksOnly(!bookmarksOnly)}><Bookmark size={16} fill={bookmarksOnly ? 'currentColor' : 'none'}/></button></div>

        <div className="hand-list" aria-label={tr("Imported hands")}>{d(loading ? <p className="list-empty">{tr("Opening your library\u2026")}</p> : visible.length === 0 ? <div className="list-empty"><FileText size={25}/><strong>{d(hands.length ? 'No matching hands' : 'A fresh starting point')}</strong><p>{d(hands.length ? 'Try another search or table size.' : 'Import a session or explore the demo below.')}</p></div> : pagedHands.map(hand => {
            const hole = hand.events.find(e => e.kind === 'deal')?.cards ?? [];
            const net = nets.get(hand.id);
            return <button key={hand.id} className={`hand-item ${selectedId === hand.id ? 'selected' : ''}`} aria-current={selectedId === hand.id ? 'true' : undefined} onClick={() => selectHand(hand.id)}>

            <div className="hand-item-top"><span className="mini-cards">{d(hole.length ? hole.map(c => <span key={c} className={`text-suit-${c[1]}`}>{d(c[0])}{d(symbols[c[1]])}</span>) : '?? ??')}</span><span className={`net ${net !== null && net !== undefined && net >= 0 ? 'positive' : 'negative'}`}>{d(net === null || net === undefined ? '—' : signedBB(net,handBlindLevel(hand).bigBlind))}</span></div>

            <div className="hand-item-title">{d(hand.bounty ? 'Bounty MTT' : 'NLH MTT')}<span>{d(hand.capacity)}{tr("-max")}</span></div>

            <span className="hand-analysis-badge">{d(sessionAnalysis.jobs[hand.id]?.state === "completed" ? "All-street estimates ready" : sessionAnalysis.jobs[hand.id] ? `${Object.keys(sessionAnalysis.jobs[hand.id].results).length} / ${sessionAnalysis.jobs[hand.id].totalDecisions} decisions · ${sessionAnalysis.jobs[hand.id].state}` : "Waiting for local solver")}</span><div className="hand-item-bottom"><span>{hand.timestampLocal.slice(11, 16)}{tr(" \u00B7 #")}{hand.id.replace('TM', '')}</span>{d(hand.demo ? <span className="demo-tag">{tr("DEMO")}</span> : annotations.find(a => a.handId === hand.id)?.bookmarked ? <Bookmark size={11} fill="currentColor"/> : null)}</div>

          </button>;
        }))}</div>

        {d(visible.length > 50 && <div className="library-pages"><button className="icon-button" aria-label={tr("Previous library page")} disabled={listPage === 0} onClick={() => setListPage(p => p - 1)}><ChevronLeft size={15}/></button><span>{d(listPage * 50 + 1)}{tr("\u2013")}{d(Math.min((listPage + 1) * 50, visible.length))}{tr(" of ")}{d(visible.length)}</span><button className="icon-button" aria-label={tr("Next library page")} disabled={(listPage + 1) * 50 >= visible.length} onClick={() => setListPage(p => p + 1)}><ChevronRight size={15}/></button></div>)}

        <div className="sidebar-bottom"><button className="demo-button" disabled={busy} onClick={() => void runImport([new File([DEMO_TEXT], 'riverlab-fictional-demo.txt')], true)}><Play size={15}/><span>{tr("Explore demo hands")}</span><ArrowUpRight size={14}/></button><button className="plain-button export-library" onClick={() => setBackupOpen(true)}><ArrowDownToLine size={13}/>{tr("Backup and restore")}</button></div>

      </aside>}



      <main id="workspace" className={`workspace ${isolated ? 'learning-workspace' : ''}`}>
    {!isolated && <nav className="workspace-nav" aria-label={tr("Workspace")}><button className="secondary" aria-pressed={workspace==='general'} onClick={()=>setWorkspace('general')}>{locale==='zh-CN'?'全街求解器':'All-street solver'}</button><button className="secondary" aria-pressed={workspace === 'solver'} onClick={() => setWorkspace('solver')}>{tr("River solver")}</button><button className="secondary" aria-pressed={workspace === 'review'} onClick={() => setWorkspace('review')}>{tr("Session review")}</button><button className="secondary" aria-pressed={false} onClick={() => setWorkspace('tutorial')}>{tr('Interactive tutorial')}</button></nav>}
    {(practiceOpened || practicing) && <div hidden={!practicing}><Suspense fallback={<p role="status">{locale === 'zh-CN' ? '正在准备练习桌……' : 'Preparing practice table…'}</p>}><PracticeWorkspace active={practicing} onLearn={request=>{setPracticeLesson({...request,sequence:++practiceLessonSequence.current});setWorkspace('tutorial');}}/></Suspense></div>}
    {(tutorialOpened || learning) && <div hidden={!learning}><Suspense fallback={<p role="status">{tr('Loading courses…')}</p>}><TutorialWorkspace onReview={() => setWorkspace('review')} active={learning} practiceLesson={practiceLesson} onReturnToPractice={()=>{setPracticeLesson(undefined);setWorkspace('practice');}}/></Suspense></div>}
    {(generalOpened||workspace==='general')&&<div hidden={workspace!=='general'}><Suspense fallback={<p role="status">{locale==='zh-CN'?'正在准备全街求解器……':'Preparing all-street solver…'}</p>}><GeneralSolverWorkspace active={workspace==='general'}/></Suspense></div>}
    <div hidden={workspace !== 'solver'}><SolverWorkspace key={solverSeed.version} initialForm={solverSeed.form} active={workspace === 'solver'}/></div>
    <div hidden={workspace !== 'review'}><JobQueuePanel onJobChanged={sessionAnalysis.refreshJob}/>

        <div className="page-heading"><div><p className="eyebrow">{tr("THE WORK BEHIND THE NEXT HAND")}</p><h1>{tr("Session review")}</h1><p className="page-subtitle">{tr("Replay the action. Find the decisions worth another look.")}</p></div><span className="session-mode"><span />{tr("POST-SESSION")}</span></div>

        <div className="stats-grid"><div className="stat"><span>{tr("Your imported hands")}</span><strong>{d(number(userHands.length))}</strong><small>{d(hasDemo ? `${hands.filter(h => h.demo).length} demo hands shown separately` : 'Personal history library')}</small></div><div className="stat"><span>{tr("Recorded hero net")}</span><strong className={totalNet >= 0 ? 'positive' : 'negative'}>{d(totalNet.toLocaleString('en-US',{maximumFractionDigits:3,signDisplay:'exceptZero'}))} <i>{tr("BB")}</i></strong><small>{tr("Sum of each hand’s net BB · not ROI")}</small></div><div className="stat"><span>{tr("Your tournaments")}</span><strong>{d(new Set(userHands.map(h => h.tournamentId)).size.toString().padStart(2, '0'))}</strong><small>{tr("Grouped by tournament ID")}</small></div><div className="stat"><span>{tr("Strategy coverage")}</span><strong className="coverage-value">{tr("Preflop \u2192 river")}</strong><small>{tr("Automatic local background analysis")}</small></div></div>

        <DecisionReviewReport hands={hands} jobs={sessionAnalysis.jobs} ready={sessionAnalysis.studiesReady} requestFor={hand=>({objective:sessionAnalysis.objectiveFor(hand),settings:sessionAnalysis.settingsFor(hand)})} onOpen={openReviewDecision}/>
        {d((message || failure) && <div className={`notice ${failure ? 'error' : ''}`} role={failure ? 'alert' : 'status'}><span>{d(failure || message)}</span><div>{d(busy && <button className="plain-button" onClick={() => workerRef.current?.cancel()}>{tr("Cancel")}</button>)}{d(problems.length > 0 && <button className="plain-button" onClick={() => setShowProblems(true)}>{tr("View import issues")}</button>)}<button className="icon-button" aria-label={tr("Dismiss message")} onClick={() => { setFailure(''); setMessage(''); }}><X size={15}/></button></div></div>)}



        {d(!selected ? <section className="empty-workspace"><div className="empty-icon"><FolderOpen size={35}/></div><span className="eyebrow">{tr("START WITH A SESSION")}</span><h2>{tr("Bring your hands to the table.")}</h2><p>{tr("Import your GGPoker PokerCraft hand histories to build a private, replayable study library.")}</p><div className="empty-actions"><button className="primary" disabled={busy} onClick={() => input.current?.click()}><Upload size={17}/>{tr("Import .txt or .zip files")}</button><button className="secondary" disabled={busy} onClick={() => void runImport([new File([DEMO_TEXT], 'riverlab-fictional-demo.txt')], true)}>{tr("Try fictional demo hands")}<ArrowRight size={16}/></button></div><div className="empty-footnote"><ShieldCheck size={15}/>{tr("Files stay on this device. The local solver runs in a separate process.")}</div><button className="text-link" onClick={() => setHelp(true)}>{tr("How to export from PokerCraft")}<ArrowUpRight size={13}/></button></section> : <div className="review-layout">

          <section className="replay-panel" aria-labelledby="hand-heading">

            <header className="panel-header"><div><span className="section-label">{d(selected.demo ? 'FICTIONAL DEMO' : 'GGPoker')}{tr(" / ")}{d(selected.capacity)}{tr("-MAX NLH")}</span><h2 ref={tableHeader} tabIndex={-1} id="hand-heading">{selected.title}</h2><span className="hand-meta">{tr("#")}{selected.id} <span>{tr("\u00B7")}</span> {d(bb(selectedLevel!.smallBlind,selectedLevel!.bigBlind))}{tr("/")}{1}{tr(" BB blinds ")}<span>{tr("\u00B7")}</span> {d(selected.players.length)}{tr(" seated ")}<span>{tr("\u00B7")}</span> {selected.timestampLocal}</span><p className="blind-level-note">{tr('1 BB = ')}{number(selectedLevel!.bigBlind)}{tr(' chips · Ante total: ')}{bb(selectedLevel!.totalAnte,selectedLevel!.bigBlind)} BB</p><details className="ante-posts"><summary>{tr('Blind level and ante contributions')}</summary><p>{tr('Values use this hand’s blind level. Ante contributions are separate from live blind bets.')}</p>{selectedLevel!.antes.map((a,i)=><p key={i}>{a.player}: {bb(a.amount,selectedLevel!.bigBlind)} BB</p>)}{!selectedLevel!.antes.length&&<p>{tr('No ante recorded')}</p>}</details></div><button className={`icon-button bookmark-button ${annotation?.bookmarked ? 'on' : ''}`} aria-label={d(annotation?.bookmarked ? 'Remove bookmark' : 'Bookmark hand')} aria-pressed={annotation?.bookmarked ?? false} onClick={() => void annotate({ bookmarked: !annotation?.bookmarked })}><Bookmark size={19} fill={annotation?.bookmarked ? 'currentColor' : 'none'}/></button></header>

            <div className="replay-tabs" role="group" aria-label={tr("Hand view")}><button aria-pressed={tab === 'strategy'} className={tab === 'strategy' ? 'active' : ''} onClick={() => setTab('strategy')}>{tr("Strategy matrix")}</button><button aria-pressed={tab === 'replay'} className={tab === 'replay' ? 'active' : ''} onClick={() => setTab('replay')}>{tr("Table replay")}</button><button aria-pressed={tab === 'source'} className={tab === 'source' ? 'active' : ''} onClick={() => setTab('source')}>{tr("Original hand text")}</button><span className="reconciled"><Check size={13}/>{tr("Chips reconciled")}</span></div>

            {d(tab === 'source' ? <div className="source-view"><div><span>{tr("Parser: ")}{d(selected.parserVersion)}</span><button className="secondary small-button" onClick={() => void exportSource()}><ArrowDownToLine size={13}/>{tr("Export source text")}</button></div><pre tabIndex={0}>{selected.raw}</pre></div> : <>

              {d(tab === 'strategy' && state ? <><div className="analysis-mode-switch"><button className="secondary" aria-pressed={analysisMode === 'session'} onClick={() => setAnalysisMode('session')}>{tr("Full-session analysis")}</button><button className="secondary" aria-pressed={analysisMode === 'river'} onClick={() => setAnalysisMode('river')}>{tr("River study (advanced)")}</button><label>{tr("Compute budget")}<select aria-label={tr("Session compute budget")} value={Object.keys(SESSION_PROFILES).find(k => JSON.stringify(SESSION_PROFILES[k]) === JSON.stringify(sessionAnalysis.settingsFor(selected))) ?? 'custom'} onChange={e => void sessionAnalysis.profile(e.target.value,selected)}><option value="quick">{tr("Quick estimate")}</option><option value="study">{tr("Study")}</option><option value="deep">{tr("Deeper study")}</option><option value="custom" disabled>{tr("Custom")}</option></select></label></div>
                {d(analysisMode === 'session' ? <><TournamentStudySetup key={`setup:${selected.id}`} hand={selected} objective={sessionAnalysis.objectiveFor(selected)} ready={sessionAnalysis.studiesReady} onSave={objective=>sessionAnalysis.configure(selected,objective)}/><SavedStudies key={`studies:${selected.id}`} hand={selected} cursor={cursor} current={sessionAnalysis.jobs[selected.id]} onOpen={id=>sessionAnalysis.openSaved(selected,id)}/><SessionAnalysisPanel key={selected.id} hand={selected} objective={sessionAnalysis.objectiveFor(selected)} cursor={cursor} job={sessionAnalysis.jobs[selected.id]} available={sessionAnalysis.available} error={sessionAnalysis.error} onJump={setCursor} onCancel={() => void sessionAnalysis.cancel(selected.id)} onRetry={() => void sessionAnalysis.retry(selected)} onPrioritize={()=>void sessionAnalysis.prioritize(selected.id)}/></> : <HandAnalysisPanel key={selected.id} hand={selected} cursor={cursor} view={analysisByHand.get(selected.id)} queue={analysisQueue} onJump={setCursor} onOpenSolver={openRiverSolver}/>)}</> : <ReviewTable hand={selected} cursor={cursor}/>)}

              <div className="replay-controls"><div className="street-jumps">{d((['preflop', 'flop', 'turn', 'river'] as const).map(street => {
                    const target = street === 'preflop' ? selected.events.findIndex(isDecision) : selected.events.findIndex(e => e.kind === 'street' && e.street === street) + 1;
                    const exists = street === 'preflop' || target > 0;
                    return <button key={street} className={state?.street === street ? 'current' : ''} disabled={!exists} onClick={() => setCursor(Math.max(0, target))}>{d(street)}</button>;
                }))}<button className="show-result" onClick={() => setCursor(selected.events.length)}>{tr("Result")}<Flag size={12}/></button></div>

                <div className="step-controls"><button className="icon-button" aria-label={tr("Previous replay event")} disabled={cursor === 0} onClick={() => setCursor(c => c - 1)}><ChevronLeft size={20}/></button><input type="range" min={0} max={selected.events.length} value={cursor} aria-label={tr("Replay event")} aria-valuetext={d(`Event ${cursor} of ${selected.events.length}`)} onChange={e => setCursor(Number(e.target.value))}/><button className="icon-button" aria-label={tr("Next replay event")} disabled={cursor === selected.events.length} onClick={() => setCursor(c => c + 1)}><ChevronRight size={20}/></button><span className="event-count">{d(cursor)}{tr(" / ")}{d(selected.events.length)}</span></div>

                <div className="current-action" aria-live="polite"><span className="action-dot"/>{d(bbEventText(state?.lastEvent,selectedLevel!.bigBlind))}</div>

              </div>

              <details className="action-history"><summary><FileText size={14}/>{tr("Full action timeline ")}<span>{d(selected.events.length)}{tr(" events")}</span></summary><ol>{d(selected.events.map((event, i) => <li key={i}><button className={cursor === i + 1 ? 'active' : ''} onClick={() => setCursor(i + 1)}><span>{d(String(i + 1).padStart(2, '0'))}</span><span>{d(bbEventText(event,selectedLevel!.bigBlind))}</span><small>{d(event.street)}</small></button></li>))}</ol></details>

            </>)}

            <footer className="panel-footer"><span><Database size={12}/>{selected.sourceName}</span><button className="plain-button danger-link" onClick={() => setConfirmDelete(true)}><Trash2 size={12}/>{tr("Remove hand")}</button></footer>

          </section>



          <aside className="analysis-panel" aria-label={tr("Decision review")}>

            <div className="analysis-tabs"><button className={panel === 'review' ? 'active' : ''} onClick={() => setPanel('review')}>{tr("Decision review")}</button><button className={panel === 'notes' ? 'active' : ''} onClick={() => setPanel('notes')}>{tr("My notes")}{d(annotation?.note ? <span className="note-indicator"/> : null)}</button></div>

            {d(panel === 'notes' ? <div className="notes-panel"><span className="eyebrow">{tr("YOUR STUDY NOTES")}</span><h3>{tr("Leave yourself a thought.")}</h3><label htmlFor="hand-note">{tr("What would you like to revisit?")}</label><textarea id="hand-note" value={note} maxLength={10000} placeholder={tr("Ranges to consider, a sizing question, or a spot to discuss…")} onChange={e => setNote(e.target.value)} onBlur={() => { if (note !== (annotation?.note ?? ''))
                void annotate({ note }); }}/><button className="secondary" onClick={() => void annotate({ note })}><Check size={14}/>{tr("Save note")}</button><small>{tr("Notes are stored only in this browser.")}</small></div> : <>

              <div className="review-intro"><span className="eyebrow">{tr("A CLOSER LOOK")}</span><h3>{d(atHeroDecision ? 'Your decision point.' : cursor === selected.events.length ? 'The hand, complete.' : 'Follow the action.')}</h3><p>{d(atHeroDecision ? 'Recorded context before your action. Use the timeline to compare each decision.' : 'Move through the hand, or jump to your next decision.')}</p>{d(nextDecision >= 0 && !atHeroDecision && <button className="secondary full-width" onClick={() => setCursor(nextDecision)}>{tr("Next hero decision")}<ArrowRight size={14}/></button>)}

                <div className="decision-metrics"><div><span>{tr("Pot in play")}</span><strong>{d(bb(state?.pot??0,selectedLevel!.bigBlind))}<small>{tr(" BB")}</small></strong></div><div><span>{d(atHeroDecision ? 'To call (BB)' : 'Hero stack')}</span><strong>{d(bb(atHeroDecision?callCost:heroState?.stack??0,selectedLevel!.bigBlind))}<small>{tr(" BB")}</small></strong></div></div>

              </div>

              <div className="solver-placeholder"><span className="solver-icon"><Settings2 size={19}/></span><div><h4>{tr("Full-session background analysis")}</h4><p>{tr("Inspect action frequencies and EVs for the selected analysis objective. Tournament setups are saved separately from BB studies.")}</p><span className="outlined-tag">{tr(selectedObjective.kind==='icm'?'ICM EV ESTIMATES':'BB EV ESTIMATES')}</span></div></div>

              <div className="readiness"><span className="section-label">{tr("ANALYSIS INPUTS")}</span><div><Check size={15}/><span>{tr("Hand actions & table stacks")}<small>{tr("Recorded and chip-reconciled")}</small></span></div><div><MoreHorizontal size={17}/><span>{tr("Opponent ranges")}<small>{tr("Not provided by hand history")}</small></span></div><div><MoreHorizontal size={17}/><span>{tr(selectedObjective.kind==='icm'?'Complete field and payouts':'Payouts & remaining field')}<small>{tr(selectedObjective.kind==='icm'?'Configured for this hand':'Required for ICM prize equity')}</small></span></div>{d((selected.bounty||(selectedObjective.kind==='icm'&&selectedObjective.bounty.kind!=='none')) && <div><MoreHorizontal size={17}/><span>{tr("Bounty rules & balances")}<small>{tr(selectedObjective.kind==='icm'&&selectedObjective.bounty.kind!=='none'?'Configured for this hand':'Title indicates bounty play only')}</small></span></div>)}</div>

              {d(state && state.layers.length > 0 && state.pot > 0 && <details className="pot-details"><summary>{tr("Contribution layers ")}<span>{d(state.layers.length)}</span></summary><p>{tr("Accounting tiers include antes and are not final side pots. Awards follow the export.")}</p>{d(state.layers.map((layer, i) => <div key={i}><span>{d(layer.uncalled ? 'Unmatched' : `Tier ${i + 1}`)}</span><strong>{d(`${bb(layer.amount,selectedLevel!.bigBlind)} BB`)}</strong><small>{d(layer.eligible.length)}{tr(" not folded")}</small></div>))}</details>)}

              <details className="import-notes"><summary>{tr("Record notes ")}<span>{d(selected.warnings.length)}</span></summary><ul>{d(selected.warnings.map(w => <li key={w}>{d(w)}</li>))}</ul></details>

            </>)}

            <div className="review-bottom"><ShieldCheck size={15}/><span>{tr("Private by default.")}<br /><small>{tr("Your hand histories stay on this device.")}</small></span></div>

          </aside>

        </div>)}

        </div><footer className="workspace-footer"><span>{tr("RIVERLAB ")}<span>{tr(" / ")}</span>{practicing ? (locale === 'zh-CN' ? '决赛桌练习' : 'FINAL TABLE PRACTICE') : tr(learning ? 'LEARNING ACADEMY' : ' PERSONAL TOURNAMENT STUDY')}</span><span>{d(practicing ? (locale === 'zh-CN' ? '本机练习 · 近似策略' : 'Local practice · approximate policies') : learning ? 'Courses & local workbooks' : demoOnly ? 'Fictional examples · excluded from your totals' : 'Post-session review · local storage')}</span></footer>

      </main>

    </div>



    {backupOpen&&<LibraryBackup jobs={sessionAnalysis.jobs} onClose={()=>setBackupOpen(false)} beforeRestore={()=>analysisQueue.pause()}/>}
    {d(dragging && <div className="drop-overlay"><Upload size={44}/><h2>{tr("Drop your session here.")}</h2><p>{tr("GGPoker .txt histories or .zip archives")}</p></div>)}

    {d((help || showProblems || confirmDelete) && <div className="modal-backdrop" onClick={() => { setHelp(false); setShowProblems(false); setConfirmDelete(false); }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={e => e.stopPropagation()}><button className="icon-button modal-close" autoFocus aria-label={tr("Close dialog")} onClick={() => { setHelp(false); setShowProblems(false); setConfirmDelete(false); }}><X size={18}/></button>

      {d(help ? <><span className="eyebrow">{tr("GETTING STARTED")}</span><h2 id="dialog-title">{tr("From PokerCraft to Riverlab.")}</h2><ol className="import-steps"><li><strong>{tr("Export your completed session.")}</strong><p>{tr("Open PokerCraft in GGPoker, choose My Tournaments, select the event and download its hand histories.")}</p></li><li><strong>{tr("Import the history files.")}</strong><p>{tr("Select the downloaded .txt files or a .zip archive. English NLH tournament records with integer chips are supported by this parser.")}</p></li><li><strong>{tr("Replay and make notes.")}</strong><p>{tr("Use street controls and hero-decision jumps. Your source text and parser version are retained.")}</p></li></ol><p className="help-note">{tr("Imported hands automatically queue every recorded decision for local background analysis. Earlier streets use sampled chip-EV estimates with unmeasured equilibrium accuracy. ICM and bounty valuation are not included. Current account exports and uncommon formats still need verification.")}</p><a className="text-link" href="https://legal.ggpoker.com/blog/pokercraft-analyze-your-ggpoker-statistics/" target="_blank" rel="noreferrer">{tr("GGPoker PokerCraft guide")}<ArrowUpRight size={13}/></a></> : confirmDelete ? <><h2 id="dialog-title">{tr("Remove this hand?")}</h2><p>{tr("This removes ")}{d(selectedId)}{tr(" and its note from this browser. Your downloaded source files are unaffected.")}</p><div className="modal-actions"><button className="secondary" onClick={() => setConfirmDelete(false)}>{tr("Keep hand")}</button><button className="danger-button" onClick={() => void removeSelected()}>{tr("Remove hand")}</button></div></> : <><span className="eyebrow">{tr("IMPORT REPORT")}</span><h2 id="dialog-title">{d(problems.length)}{tr(" import issue")}{d(problems.length === 1 ? '' : 's')}</h2><p>{tr("These records need attention. See the status message for imported and duplicate counts.")}</p><div className="problem-list">{d(problems.map((problem, i) => <div key={i}><strong>{d(problem.handId ?? 'File')}<small>{d(problem.source)}</small></strong><p>{d(problem.message)}</p></div>))}</div><button className="secondary" onClick={() => download('riverlab-import-issues.json', JSON.stringify(problems, null, 2), 'application/json')}><ArrowDownToLine size={14}/>{tr("Export issue report")}</button></>)}

    </div></div>)}

  </div>;
}

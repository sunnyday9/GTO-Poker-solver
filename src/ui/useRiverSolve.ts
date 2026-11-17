import { useEffect, useRef, useState } from 'react';
import type { BrowserSolveSnapshot, SolverWorkerReply, SolverWorkerRequest } from '../solver/browser-session';
import type { parseSolveForm } from './solve-conditions';

type Request = ReturnType<typeof parseSolveForm>;
interface Result { key: string; snapshot?: BrowserSolveSnapshot; error?: string; status: 'waiting' | 'running' | 'done' | 'cancelled' | 'error' }
interface ActiveRiverJob { worker: Worker; key: string; id: string; running: boolean; timer: ReturnType<typeof setTimeout>; fail: (error: unknown) => void }
const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);
function terminateWorker(worker: Worker) { try { worker.terminate(); } catch { /* Cleanup must not hide the reported worker failure. */ } }

export function useRiverSolve(request: Request | null, automatic: boolean, path: string[], workspaceActive = true) {
  const key = request ? JSON.stringify(request) : '';
  const [manual, setManual] = useState({ key: '', serial: 0 });
  const [result, setResult] = useState<Result>({ key: '', status: 'waiting' });
  const latest = useRef(result);
  const stored = useRef<Result | null>(null);
  const inspected = useRef(new Map<string, BrowserSolveSnapshot>());
  const consumedManual = useRef(0);
  const active = useRef<ActiveRiverJob | null>(null);
  const stop = useRef<() => void>(() => {});
  const pathRef = useRef(path); pathRef.current = path;
  const remember = (next: Result) => {
    if (next.snapshot) {
      if (stored.current?.key !== next.key || stored.current.snapshot?.iterations !== next.snapshot.iterations) inspected.current.clear();
      inspected.current.set(JSON.stringify(next.snapshot.node?.path ?? pathRef.current), next.snapshot);
      if (inspected.current.size > 32) {
        const oldest = [...inspected.current.keys()].find(path => path !== '[]');
        if (oldest) inspected.current.delete(oldest);
      }
      stored.current = next;
    }
  };
  const publish = (next: Result) => {
    latest.current = next;
    remember(next);
    setResult(next);
  };
  const terminate = () => {
    const job = active.current;
    if (!job) return;
    clearTimeout(job.timer); active.current = null; terminateWorker(job.worker);
    if (job.running && latest.current.key === job.key) publish({ ...latest.current, status: 'cancelled' });
  };
  useEffect(() => {
    if (!workspaceActive) {
      stop.current();
      terminate();
      if (key && latest.current.key === key && latest.current.status === 'waiting') publish({ ...latest.current, status: 'cancelled' });
      return;
    }
    const manualStart = manual.serial !== consumedManual.current && manual.key === key;
    consumedManual.current = manual.serial;
    if (active.current && (active.current.key !== key || manualStart || (!automatic && active.current.running))) terminate();
    const compatible = latest.current.key === key ? latest.current : stored.current?.key === key ? stored.current : null;
    // A scheduling preference never invalidates computed work. A Compute click is
    // a one-shot command, rather than permission to rerun this request forever.
    if (!manualStart && compatible && (compatible.snapshot || compatible.status === 'cancelled')) {
      if (latest.current !== compatible) publish(compatible);
      return;
    }
    if (!key || (!automatic && !manualStart)) { publish({ key, status: 'waiting' }); return; }
    let cancelled = false;
    publish({ key, status: 'waiting' });
    const debounce = setTimeout(() => {
      if (cancelled || !request) return;
      const id = crypto.randomUUID();
      let worker: Worker | undefined, timer: ReturnType<typeof setTimeout> | undefined;
      const fail = (error: unknown) => {
        const job = active.current;
        if (job?.id !== id) return;
        clearTimeout(job.timer); active.current = null; terminateWorker(job.worker);
        publish({ ...latest.current, key, status: 'error', error: errorMessage(error) });
      };
      try {
        worker = new Worker(new URL('../solver-worker.ts', import.meta.url), { type: 'module' });
        const created = worker;
        timer = setTimeout(() => fail('The solve exceeded the browser time limit. Narrow the ranges or reduce the betting tree.'), 35_000);
        active.current = { worker: created, key, id, running: true, timer, fail };
        publish({ key, status: 'running' });
        const post = (message: SolverWorkerRequest) => {
          try { created.postMessage(message); }
          catch (error) { fail(error); }
        };
        let awaitingRoot: BrowserSolveSnapshot | undefined;
        created.onmessage = (event: MessageEvent<SolverWorkerReply>) => {
          if (active.current?.id !== id || event.data.id !== id) return;
          if (event.data.type === 'error') { fail(event.data.message); return; }
          const snapshot = event.data.snapshot;
          const root = inspected.current.get('[]');
          if (snapshot.phase !== 'running' && snapshot.node?.path.length
            && (root?.iterations !== snapshot.iterations || root.phase !== snapshot.phase)) {
            // Training may have advanced after the learner left the root. Obtain
            // its final strategy before exposing completion, so an input edit can
            // immediately terminate this worker without losing the completed root.
            awaitingRoot = snapshot;
            post({ type: 'inspect', id, path: [] });
            return;
          }
          if (awaitingRoot && snapshot.node?.path.length === 0 && snapshot.phase !== 'running') {
            const completed = awaitingRoot;
            awaitingRoot = undefined;
            remember({ key, snapshot, status: 'done' });
            if (active.current?.id === id) active.current.running = false;
            clearTimeout(timer!);
            const visible = pathRef.current.length ? completed : snapshot;
            publish({ key, snapshot: visible, status: 'done' });
            if (JSON.stringify(visible.node?.path) !== JSON.stringify(pathRef.current)) {
              post({ type: 'inspect', id, path: pathRef.current });
            }
            return;
          }
          const job = active.current;
          if (job?.id !== id) return;
          job.running = snapshot.phase === 'running';
          if (!job.running) clearTimeout(timer!);
          publish({ key, snapshot, status: job.running ? 'running' : 'done' });
        };
        created.onerror = event => { event.preventDefault(); fail(event.message || 'The solver worker could not start.'); };
        post({ type: 'start', id, ...request, path: pathRef.current });
      } catch (error) {
        if (active.current?.id === id) fail(error);
        else {
          if (timer !== undefined) clearTimeout(timer);
          if (worker) terminateWorker(worker);
          publish({ key, status: 'error', error: errorMessage(error) });
        }
      }
    }, 450);
    const dispose = () => {
      cancelled = true; clearTimeout(debounce);
    };
    stop.current = () => { dispose(); terminate(); };
    return dispose;
    // The serialized request is the identity of the solve; paths only inspect the existing session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, automatic, manual.serial, workspaceActive]);
  // Completed workers serve read-only node inspection until the request changes
  // or this workspace unmounts. Their training loop has already stopped.
  useEffect(() => () => { stop.current(); }, []);
  useEffect(() => {
    const job = active.current;
    if (job?.key === key) {
      try { job.worker.postMessage({ type: 'inspect', id: job.id, path } satisfies SolverWorkerRequest); }
      catch (error) { job.fail(error); }
    }
    else if (stored.current?.key === key) {
      const snapshot = inspected.current.get(JSON.stringify(path));
      if (snapshot) publish({ ...stored.current, snapshot });
    }
    // Navigation only inspects the current worker or previously computed nodes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, JSON.stringify(path)]);
  const visible = result.key === key ? result : { key, status: 'waiting' as const };
  return {
    ...visible,
    inspectionLimited: !!visible.snapshot && active.current?.key !== key,
    canInspectPath: (nextPath: string[]) => workspaceActive && (active.current?.key === key ||
      stored.current?.key === key && inspected.current.has(JSON.stringify(nextPath))),
    run: () => setManual(m => ({ key, serial: m.serial + 1 })),
    cancel: () => {
      stop.current();
      publish(latest.current.key === key ? { ...latest.current, status: 'cancelled' } : { key, status: 'cancelled' });
    },
  };
}

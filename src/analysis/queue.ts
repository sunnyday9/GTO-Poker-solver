import type { Hand } from '../domain/types';
import { isDecision } from '../domain/types';
import type { BrowserSolveSnapshot, SolverWorkerReply, SolverWorkerRequest } from '../solver/browser-session';
import { parseSolveForm } from '../ui/solve-conditions';
import { analysisKey, configureHand, handIdentity, pathKey, recordedPaths, replayPath, usableResult } from './hand-analysis';
import type { AnalysisResult, HandAnalysis } from './hand-analysis';

export interface AnalysisWorker { post(message: SolverWorkerRequest): void; terminate(): void }
export type WorkerFactory = (message: (reply: SolverWorkerReply) => void, error: (message: string) => void) => AnalysisWorker;
export interface AnalysisView {
  record: HandAnalysis; key: string; status: 'queued' | 'running' | 'complete' | 'error' | 'cancelled';
  progress?: BrowserSolveSnapshot; error?: string; saving?: boolean;
}

/** One bounded training job at a time. Persist only configured roots and their exact recorded decision nodes. */
export class HandAnalysisQueue {
  private views = new Map<string, AnalysisView>();
  private hands = new Map<string, Hand>();
  private listeners = new Set<() => void>();
  private snapshot: readonly AnalysisView[] = [];
  private enabled = false;
  private serial = 0;
  private writes: Promise<void> = Promise.resolve();
  private active: { token: number; handId: string; port: AnalysisWorker; timer: ReturnType<typeof setTimeout> } | null = null;
  constructor(private factory: WorkerFactory, private save: (record: HandAnalysis) => Promise<void>) {}
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  getSnapshot = () => this.snapshot;
  private emit() { this.snapshot = [...this.views.values()]; this.listeners.forEach(l => l()); }
  resume() { this.enabled = true; this.pump(); }
  pause() {
    this.enabled = false;
    if (this.active) { const view = this.views.get(this.active.handId); this.close(); if (view) view.status = 'queued'; this.emit(); }
  }
  private close() { if (this.active) { clearTimeout(this.active.timer); this.active.port.terminate(); this.active = null; } }
  private persist(record: HandAnalysis) {
    const operation = this.writes.then(() => this.save(record));
    this.writes = operation.catch(() => {}); return operation;
  }
  async configure(hand: Hand, record: HandAnalysis, restored = false): Promise<void> {
    if (record.handId !== hand.id || record.handIdentity !== handIdentity(hand)) throw new Error('Analysis and hand identity do not match.');
    if (configureHand(hand, record.form, record.origin).rootCursor !== record.rootCursor) throw new Error('The saved analysis root does not match this hand.');
    const key = analysisKey(record), previous = this.views.get(hand.id);
    this.hands.set(hand.id, hand);
    if (previous?.key === key && ['queued', 'running', 'complete'].includes(previous.status)) return;
    if (this.active?.handId === hand.id) this.close();
    const view: AnalysisView = { record: usableResult(record) ? record : { ...record, result: undefined }, key, status: usableResult(record) ? 'complete' : 'queued', saving: true };
    this.views.set(hand.id, view); this.emit();
    if (restored && view.status === 'complete') { view.saving = false; this.emit(); return; }
    try {
      await this.persist(view.record);
      if (this.views.get(hand.id) !== view) return;
      view.saving = false; this.emit(); this.pump();
    } catch (error) {
      if (this.views.get(hand.id) !== view) return;
      view.saving = false; view.status = 'error'; view.error = error instanceof Error ? error.message : String(error); this.emit(); this.pump();
    }
  }
  cancel(handId: string) {
    const view = this.views.get(handId);
    if (!view || view.status === 'complete') return;
    if (this.active?.handId === handId) this.close();
    view.status = 'cancelled'; this.emit(); this.pump();
  }
  async remove(handId: string) {
    if (this.active?.handId === handId) this.close();
    this.views.delete(handId); this.hands.delete(handId); this.emit(); this.pump(); await this.writes;
  }
  private pump() {
    if (!this.enabled || this.active) return;
    const view = [...this.views.values()].find(v => v.status === 'queued' && !v.saving);
    if (!view) return;
    const hand = this.hands.get(view.record.handId)!;
    const token = ++this.serial, id = `hand-${token}`;
    const paths = recordedPaths(hand, view.record), result: AnalysisResult = { summary: null!, nodes: {}, errors: {} };
    for (let cursor = view.record.rootCursor; cursor <= hand.events.length; cursor++) if (cursor === hand.events.length || isDecision(hand.events[cursor])) {
      const query = replayPath(hand, view.record, cursor);
      if (query.error) result.errors[`cursor:${cursor}`] = query.error;
    }
    let query = 0;
    const current = () => this.active?.token === token && this.views.get(hand.id) === view;
    const fail = (message: string) => {
      if (!current()) return;
      this.close(); view.status = 'error'; view.error = message; this.emit(); this.pump();
    };
    const finish = async () => {
      if (!current()) return;
      this.close(); view.record = { ...view.record, result, updatedAt: new Date().toISOString() }; view.saving = true;
      try {
        await this.persist(view.record);
        if (this.views.get(hand.id) !== view) return;
        view.status = 'complete'; view.progress = undefined; view.saving = false; this.emit(); this.pump();
      } catch (error) {
        if (this.views.get(hand.id) !== view) return;
        view.status = 'error'; view.saving = false; view.error = `Computed, but could not save: ${error instanceof Error ? error.message : String(error)}`; this.emit(); this.pump();
      }
    };
    const port = this.factory(reply => {
      if (!current() || reply.id !== id) return;
      if (reply.type === 'error') { fail(reply.message); return; }
      const snapshot = reply.snapshot;
      if (snapshot.phase === 'running') { view.progress = snapshot; this.emit(); return; }
      if (JSON.stringify(snapshot.specification) !== JSON.stringify(parseSolveForm(view.record.form).specification)) { fail('The solver returned a result for different conditions.'); return; }
      if (query === 0) result.summary = snapshot;
      const key = pathKey(paths[query]);
      if (snapshot.node && pathKey(snapshot.node.path) === key) result.nodes[key] = snapshot.node;
      else result.errors[key] = snapshot.nodeError || 'The solver did not return the requested decision.';
      query++;
      if (query < paths.length) port.post({ type: 'inspect', id, path: paths[query] });
      else void finish();
    }, fail);
    this.active = { token, handId: hand.id, port, timer: setTimeout(() => fail('Hand analysis exceeded its time limit. Try a smaller betting tree.'), 45_000) };
    view.status = 'running'; view.progress = undefined; this.emit();
    const request = parseSolveForm(view.record.form);
    port.post({ type: 'start', id, ...request, path: [] });
  }
}

export const browserAnalysisWorker: WorkerFactory = (message, error) => {
  const worker = new Worker(new URL('../solver-worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = event => message(event.data);
  worker.onerror = event => error(event.message || 'The hand-analysis worker could not start.');
  return { post: request => worker.postMessage(request), terminate: () => worker.terminate() };
};

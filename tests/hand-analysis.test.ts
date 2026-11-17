import { describe, expect, it } from 'vitest';
import { DEMO_TEXT } from '../src/demo';
import { parseText } from '../src/domain/parser';
import { analysisCursor, analysisKey, configureHand, demoAnalysis, handIdentity, pathKey, recordedPaths, replayPath, riverRoot, usableResult } from '../src/analysis/hand-analysis';
import { HandAnalysisQueue } from '../src/analysis/queue';
import type { WorkerFactory } from '../src/analysis/queue';
import type { HandAnalysis } from '../src/analysis/hand-analysis';
import { parseSolveForm } from '../src/ui/solve-conditions';
import { BrowserRiverSession } from '../src/solver/browser-session';
import type { SolverWorkerReply, SolverWorkerRequest } from '../src/solver/browser-session';

const hands = parseText(DEMO_TEXT, 'demo.txt', 'demo-source', true).hands;
const first = hands[0], split = hands[4];
function harness() {
  const workers: { messages: SolverWorkerRequest[]; stopped: boolean; reply: (reply: SolverWorkerReply) => void }[] = [];
  const writes: HandAnalysis[] = [];
  const factory: WorkerFactory = (reply) => {
    const worker = { messages: [] as SolverWorkerRequest[], stopped: false, reply };
    workers.push(worker);
    return { post: message => worker.messages.push(message), terminate: () => { worker.stopped = true; } };
  };
  const queue = new HandAnalysisQueue(factory, async record => { writes.push(structuredClone(record)); });
  queue.resume();
  return { queue, workers, writes };
}
async function completeWorker(worker: ReturnType<typeof harness>['workers'][number]) {
  const start = worker.messages[0];
  if (start.type !== 'start') throw new Error('Expected a solve request');
  const session = new BrowserRiverSession(start.specification, start.budget); session.step();
  let index = 0;
  while (index < worker.messages.length) {
    const request = worker.messages[index++];
    worker.reply({ type: 'snapshot', id: request.id, snapshot: session.snapshot(request.path, 'iteration-budget') });
  }
  await new Promise(resolve => setTimeout(resolve, 0));
}

describe('hand-linked river analysis', () => {
  it('auto-configures only authored, supported demos and explains each unsupported hand', () => {
    expect(hands.map(h => !!demoAnalysis(h))).toEqual([true, false, false, false, true]);
    expect(riverRoot(hands[1]).reason).toContain('all-in runout');
    expect(riverRoot(hands[2]).reason).toContain('preflop');
    expect(riverRoot(hands[3]).reason).toContain('turn');
    expect(demoAnalysis({ ...first, demo: false })).toBeNull();
    expect(demoAnalysis({ ...first, raw: first.raw + '\nchanged' })).toBeNull();
    expect(riverRoot(first).root?.form.oopRange).toBe('');
    expect(() => configureHand(first, riverRoot(first).root!.form)).toThrow('both players');
  });
  it('includes exact recorded bet/raise sizes and matches hero decisions without showdown leakage', () => {
    const record = demoAnalysis(first)!, root = riverRoot(first).root!;
    const hero = analysisCursor(first), query = replayPath(first, record, hero);
    expect(first.events[hero].player).toBe(first.hero);
    expect(query).toEqual({ path: ['r:600'], error: '' });
    expect(recordedPaths(first, record)).toEqual([[], ['r:600'], ['r:600', 'r:1800'], ['r:600', 'r:1800', 'call']]);
    expect(replayPath(first, record, root.cursor - 1).error).toContain('starts on the river');
    const missingSize = { ...record, form: { ...record.form, betSizes: '50, 100' } };
    expect(replayPath(first, missingSize, hero).error).toContain('outside the configured');
    expect(record.form.oopRange).toBe('ALL'); expect(record.form.ipRange).toBe('ALL');
    expect(() => configureHand(first, { ...record.form, pot: '1' })).toThrow('must match');
  });
  it('queues one worker at a time, attaches recorded response nodes and saves completed results', async () => {
    const { queue, workers, writes } = harness();
    await queue.configure(first, demoAnalysis(first)!);
    await queue.configure(split, demoAnalysis(split)!);
    await queue.configure(first, demoAnalysis(first)!);
    expect(workers).toHaveLength(1);
    expect(writes).toHaveLength(2);
    expect(queue.getSnapshot().map(v => v.status)).toEqual(['running', 'queued']);
    await completeWorker(workers[0]);
    expect(workers[0].stopped).toBe(true); expect(workers).toHaveLength(2);
    const result = queue.getSnapshot()[0].record.result!;
    expect(result.nodes[pathKey(['r:600'])].player).toBe(1);
    expect(result.nodes[pathKey(['r:600', 'r:1800', 'call'])].status).toBe('terminal');
    expect(writes.some(w => w.handId === first.id && w.result)).toBe(true);
    expect(usableResult(queue.getSnapshot()[0].record)).toBe(true);
    await completeWorker(workers[1]);
    expect(queue.getSnapshot().every(v => v.status === 'complete')).toBe(true);
    queue.pause();
  });
  it('invalidates changed conditions and rejects stale replies from a terminated solve', async () => {
    const { queue, workers } = harness(), record = demoAnalysis(first)!;
    await queue.configure(first, record);
    const stale = workers[0], start = stale.messages[0];
    if (start.type !== 'start') throw new Error('Expected start');
    const old = new BrowserRiverSession(start.specification, start.budget); old.step();
    const next = configureHand(first, { ...record.form, oopRange: 'QQ' });
    await queue.configure(first, next);
    expect(stale.stopped).toBe(true);
    stale.reply({ type: 'snapshot', id: start.id, snapshot: old.snapshot([], 'target-reached') });
    expect(queue.getSnapshot()[0].key).toBe(analysisKey(next));
    expect(queue.getSnapshot()[0].record.result).toBeUndefined();
    expect(queue.getSnapshot()[0].status).toBe('running');
    queue.cancel(first.id);
    expect(queue.getSnapshot()[0].status).toBe('cancelled'); expect(workers[1].stopped).toBe(true);
    queue.pause();
  });
  it('restores compatible saved solutions without recomputing, and removes analysis safely', async () => {
    const h = harness(), record = demoAnalysis(split)!;
    await h.queue.configure(split, record); await completeWorker(h.workers[0]);
    const saved = structuredClone(h.queue.getSnapshot()[0].record);
    h.queue.pause();
    const restored = harness(); await restored.queue.configure(split, saved, true);
    expect(restored.workers).toHaveLength(0); expect(restored.writes).toHaveLength(0);
    expect(restored.queue.getSnapshot()[0].status).toBe('complete');
    expect(saved.handIdentity).toBe(handIdentity(split));
    const mutated = { ...saved, form: { ...saved.form, oopRange: 'AA' } };
    expect(usableResult(mutated)).toBe(false);
    await restored.queue.remove(split.id); expect(restored.queue.getSnapshot()).toHaveLength(0);
    restored.queue.pause();
  });
  it('keeps out-of-tree recorded decisions explicit instead of attaching a nearby action', async () => {
    const h = harness(), preset = demoAnalysis(first)!;
    await h.queue.configure(first, configureHand(first, { ...preset.form, betSizes: '50, 100' }));
    await completeWorker(h.workers[0]);
    const result = h.queue.getSnapshot()[0].record.result!;
    expect(Object.keys(result.nodes)).toEqual(['[]']);
    expect(Object.values(result.errors).some(message => message.includes('outside the configured'))).toBe(true);
    h.queue.pause();
  });
  it('reports persistence failure and permits a retry without leaving the queue stuck', async () => {
    let rejectSave = true, workers = 0;
    const factory: WorkerFactory = () => { workers++; return { post() {}, terminate() {} }; };
    const queue = new HandAnalysisQueue(factory, async () => { if (rejectSave) throw new Error('Storage full'); });
    queue.resume(); await queue.configure(first, demoAnalysis(first)!);
    expect(queue.getSnapshot()[0].status).toBe('error'); expect(queue.getSnapshot()[0].error).toBe('Storage full'); expect(workers).toBe(0);
    rejectSave = false; await queue.configure(first, demoAnalysis(first)!);
    expect(queue.getSnapshot()[0].status).toBe('running'); expect(workers).toBe(1); queue.pause();
  });
});

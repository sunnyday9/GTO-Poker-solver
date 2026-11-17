import { BrowserRiverSession } from './solver/browser-session';
import type { SolvePhase, SolverWorkerReply, SolverWorkerRequest } from './solver/browser-session';
import { ResourceLimitError } from './solver/cfr';

let session: BrowserRiverSession | null = null, jobId = '', path: string[] = [], phase: SolvePhase = 'running';
const reply = (message: SolverWorkerReply) => self.postMessage(message);
function publish() {
  if (session) reply({ type: 'snapshot', id: jobId, snapshot: session.snapshot(path, phase) });
}
async function run(message: Extract<SolverWorkerRequest, { type: 'start' }>) {
  jobId = message.id; path = message.path; phase = 'running';
  session = new BrowserRiverSession(message.specification, message.budget);
  let lastPublished = -Infinity;
  while (session.iterations < message.budget.iterations) {
    const chunkStart = performance.now();
    try {
      do { session.step(); }
      while (performance.now() - chunkStart < 50 && session.iterations < message.budget.iterations && performance.now() - session.started < message.budget.maxTimeMs);
    } catch (error) {
      if (!(error instanceof ResourceLimitError)) throw error;
      phase = 'resource-limit'; publish(); return;
    }
    const elapsed = performance.now() - session.started;
    if (elapsed - lastPublished > 500 || session.iterations === message.budget.iterations) {
      if (session.quality().exploitability! <= message.budget.targetExploitability) { phase = 'target-reached'; publish(); return; }
      publish(); lastPublished = elapsed;
    }
    if (elapsed >= message.budget.maxTimeMs) { phase = 'time-budget'; publish(); return; }
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  phase = 'iteration-budget'; publish();
}
self.onmessage = (event: MessageEvent<SolverWorkerRequest>) => {
  const message = event.data;
  if (message.type === 'start') {
    void run(message).catch(error => reply({ type: 'error', id: message.id, message: error instanceof Error ? error.message : String(error) }));
  } else if (message.id === jobId && session) {
    path = message.path;
    try { publish(); } catch (error) { reply({ type: 'error', id: jobId, message: error instanceof Error ? error.message : String(error) }); }
  }
};

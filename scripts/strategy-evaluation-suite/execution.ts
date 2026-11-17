import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Wall-clock kill runs outside evaluator code, so synchronous loops cannot bypass it. */
export function runBounded(args: string[], timeoutMs: number, cwd = process.cwd(), stdoutLimitBytes = 32 * 1024 * 1024) {
  return new Promise<{ status: 'finished' | 'timeout' | 'error'; code: number | null; signal: string | null; stdout: string; stdoutBytes: number; stdoutTruncated: boolean; stdoutLimitBytes: number; stderr: string; elapsedMs: number; timeoutMs: number }>(resolve => {
    const started = performance.now(); let stdout = '', stdoutBytes = 0, stderr = '', timedOut = false, settled = false;
    const child = spawn(process.execPath, args, { cwd, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    // Workers are single Node processes and never spawn descendants. Heap is bounded in args.
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, Math.max(1, timeoutMs));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdoutBytes += Buffer.byteLength(chunk, 'utf8'); if (stdoutBytes <= stdoutLimitBytes) stdout += chunk; });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-262144); });
    const finish = (status: 'finished' | 'timeout' | 'error', code: number | null, signal: string | null) => {
      if (settled) return; settled = true; clearTimeout(timer);
      resolve({ status, code, signal, stdout, stdoutBytes, stdoutTruncated: stdoutBytes > stdoutLimitBytes, stdoutLimitBytes, stderr, elapsedMs: performance.now() - started, timeoutMs });
    };
    child.on('error', error => { stderr += error.message; finish('error', null, null); });
    child.on('close', (code, signal) => finish(timedOut ? 'timeout' : 'finished', code, signal));
  });
}

interface WorkerResultFailure { status: 'resource-exit' | 'incomplete'; reason: string; resultPath?: string; resultReadError?: string }
/** Process failure is classified before any potentially partial result file is read. */
export async function runWorkerResult(args: string[], timeoutMs: number, cwd = process.cwd(), resultPath?: string, stdoutLimitBytes = 32 * 1024 * 1024) {
  const execution = await runBounded(args, timeoutMs, cwd, stdoutLimitBytes);
  let failure: WorkerResultFailure | undefined, observed: Record<string, any> | undefined;
  if (execution.status !== 'finished') failure = { status: execution.status === 'timeout' ? 'resource-exit' : 'incomplete', reason: `Hard worker ${execution.status}; partial profile never scored.`, resultPath };
  else if (execution.code !== 0) failure = { status: execution.code === 2 || /heap out of memory|allocation failed/i.test(execution.stderr) ? 'resource-exit' : 'incomplete', reason: `Worker exited with code ${execution.code}; output cannot be scored.`, resultPath };
  else if (execution.stdoutTruncated) failure = { status: 'resource-exit', reason: 'Worker JSON exceeded the declared32MiB stdout capture limit; no trimmed result scored.', resultPath };
  else {
    try {
      const text = resultPath ? readFileSync(resultPath, 'utf8') : execution.stdout.trim().split('\n').reverse().find(line => line.trim().startsWith('{'));
      if (!text) throw new Error('Missing JSON worker result.');
      const value = JSON.parse(text);
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Worker JSON result must be an object.');
      observed = value;
    } catch (error) {
      failure = { status: 'incomplete', reason: 'Successful worker produced unreadable or malformed JSON; raw evidence retained.', resultPath,
        resultReadError: `JSON result read/parse failed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
  return { execution, observed, failure };
}

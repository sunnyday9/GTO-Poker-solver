import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
/** A separate parent process enforces timeouts even while the worker runs synchronous CPU loops. */
export async function spawnBounded(args: string[], timeoutMs: number) {
  const started = performance.now();
  return await new Promise<{ status: 'finished' | 'timeout' | 'error'; code: number | null; stdout: string; stderr: string; elapsedMs: number }>(resolve => {
    const child = spawn(process.execPath, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', data => { stdout = (stdout + String(data)).slice(-8192); });
    child.stderr.on('data', data => { stderr = (stderr + String(data)).slice(-8192); });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, Math.max(1, timeoutMs));
    child.once('error', error => { clearTimeout(timer); resolve({ status: 'error', code: null, stdout, stderr: String(error), elapsedMs: performance.now() - started }); });
    child.once('close', code => { clearTimeout(timer); resolve({ status: timedOut ? 'timeout' : 'finished', code, stdout, stderr, elapsedMs: performance.now() - started }); });
  });
}

/** Public CLI worker boundary: a result file is evidence only after successful execution. */
export async function runBoundedResult(args: string[], timeoutMs: number, resultPath: string) {
  const execution = await spawnBounded(args, timeoutMs);
  const result: Record<string, any> | undefined = execution.status === 'finished' && execution.code === 0 && existsSync(resultPath)
    ? JSON.parse(readFileSync(resultPath, 'utf8')) : undefined;
  return { execution, result };
}

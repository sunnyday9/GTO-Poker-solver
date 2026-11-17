import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { compileMultiway, settleMultiway, subsetPrizeEquity } from '../scripts/independent-multiway-evaluation/reference';
import { positions } from '../scripts/independent-multiway-evaluation/fixtures';
import { evaluateEarlier } from '../scripts/independent-earlier-evaluation/profile';

describe('portable independent multiway reference', () => {
  it('accounts side-pot eligibility, refunds, ties and clockwise odd chips exactly', () => {
    const result = settleMultiway([0, 0, 0, 10, 10, 10], [3, 5, 5, 0, 0, 0], [false, false, true, true, true, true], [9, 9, 99, 0, 0, 0], 0);
    expect(result.stacks).toEqual([4, 9, 0, 10, 10, 10]);
    expect(result.knockouts).toEqual([{ victim: 2, winners: [] }]);
  });
});


it('values asymmetric ICM and simultaneous tied busts from exact place probabilities', () => {
  expect(subsetPrizeEquity([1, 1, 2, 0, 0, 0], [100, 60, 0, 0, 0, 0])).toEqual([45, 45, 70, 0, 0, 0]);
  expect(subsetPrizeEquity([10, 0, 0, 0, 0, 0], [100, 60, 40, 0, 0, 0], [1, 2, 2, 1, 1, 1])).toEqual([100, 50, 50, 0, 0, 0]);
});

it('exports a complete counterfactual response profile without a complete-hand quality claim', () => {
  const reference = compileMultiway(positions(6)[0]);
  const distributions = Object.fromEntries(Object.entries(reference.observations).map(([key, observation]) => {
    const actions = Object.keys(reference.worlds.flatMap(w => {
      const nodes: any[] = []; const visit = (node: any) => { if ('utility' in node) return; if (node.informationSet === key) nodes.push(node); Object.values(node.actions).forEach(visit); }; visit(w.root); return nodes;
    })[0].actions);
    return [key, Object.fromEntries(actions.map(action => [action, 1 / actions.length]))];
  }));
  const result = evaluateEarlier(reference, { gameHash: reference.gameHash, complete: true, distributions, provenance: 'test frozen profile' });
  expect(result.status).toBe('evaluated');
  expect(result.gains).toHaveLength(6);
  expect(result.completeProfileGate).toBe('not-evaluated');
  const corrupt = structuredClone(reference); const terminal: any = corrupt.worlds[0].root; terminal.actions.fold = { utility: [1, 0, 0, 0, 0, 0] };
  expect(() => evaluateEarlier(corrupt, { gameHash: reference.gameHash, complete: true, distributions, provenance: 'negative control' })).toThrow('Invalid zero-sum utility');
});

it('keeps a short all-in from reopening a prior full raiser in a six-seat river profile', () => {
  const p = { ...positions(6)[12], stacks: [20, 20, 14, 20, 20, 20], prefixEvents: ['1:r:10', '2:r:12', '3:call', '4:fold', '5:fold', '0:fold'] };
  const reference = compileMultiway(p);
  for (const world of reference.worlds) {
    expect('utility' in world.root).toBe(false);
    if (!('utility' in world.root)) expect(Object.keys(world.root.actions)).toEqual(['fold', 'call']);
  }
});

it('rejects malformed declared chance support rather than normalizing invalid weights', () => {
  const p = positions(6)[0];
  expect(() => compileMultiway({ ...p, boards: [{ cards: p.boards[0].cards, weight: -1 }] })).toThrow('Invalid multiway fixture');
});

it('queries the actual shipped conditional policy for every counterfactual response', async () => {
  const { freezePracticePolicy } = await import('../scripts/independent-multiway-evaluation/contestant');
  const reference = compileMultiway(positions(6, true)[0]);
  const frozen = freezePracticePolicy(reference, 20261112);
  const result = evaluateEarlier(reference, frozen.policy);
  expect(frozen.correctnessGate).toBe(true);
  expect(result.status).toBe('evaluated');
  expect(frozen.records.length).toBeGreaterThan(1);
  expect(frozen.records.every(x => x.record.passes > 0 && x.record.passes <= 32)).toBe(true);
});

it('reopens a full raise and preserves nine-seat actor ordering through actual policy replay', async () => {
  const { freezePracticePolicy } = await import('../scripts/independent-multiway-evaluation/contestant');
  const p = { ...positions(9)[12], stacks: [40, 40, 22, 40, 40, 40, 40, 40, 40], prefixEvents: ['1:r:10', '2:r:20', '3:call', '4:fold', '5:fold', '6:fold', '7:fold', '8:fold', '0:fold'] };
  const reference = compileMultiway(p);
  const root = reference.worlds[0].root;
  if ('utility' in root) throw new Error('Expected actor decision.');
  expect(root.actor).toBe(1);
  expect(Object.keys(root.actions)).toContain('r:30');
  expect(freezePracticePolicy(reference, 42).correctnessGate).toBe(true);
});

it('attributes a knockout to the winner of the last eligible contribution tier', () => {
  const result = settleMultiway([0, 0, 0, 10, 10, 10], [3, 5, 5, 0, 0, 0], [false, false, false, true, true, true], [9, 8, 7, 0, 0, 0], 0);
  expect(result.stacks).toEqual([9, 4, 0, 10, 10, 10]);
  expect(result.knockouts).toEqual([{ victim: 2, winners: [1] }]);
});

it('reports exact finite-model pairwise intervals and leaves tied actions unresolved', async () => {
  const { finiteActionComparisons } = await import('../scripts/independent-multiway-evaluation/compare');
  const game = { gameHash: 'exact-gap', referenceHash: 'oracle', complete: true, objective: 'chip-ev' as const, units: 'chips' as const, baseline: 'final-stack-minus-original-hand-starting-stack', scales: [10, 10, 10, 10, 10, 10], startingPot: 10, players: 6, measurement: 'complete-finite-profile' as const,
    worlds: [{ probability: 1, root: { actor: 0, informationSet: 'same-view', actions: { best: { utility: [1, -1, 0, 0, 0, 0] }, worse: { utility: [-1, 1, 0, 0, 0, 0] }, tied: { utility: [1, -1, 0, 0, 0, 0] } } } }] };
  const rows = finiteActionComparisons(game, { gameHash: game.gameHash, complete: true, distributions: { 'same-view': { best: 0.4, worse: 0.2, tied: 0.4 } }, provenance: 'fixed' }, 2);
  expect(rows[0].pairs.find((p: any) => p.first === 'best' && p.second === 'worse')).toMatchObject({ gap: 2, interval95: [2, 2], halfWidth: 0, halfWidthGate: true, conclusion: 'first-higher-in-declared-finite-model' });
  expect(rows[0].pairs.find((p: any) => p.first === 'best' && p.second === 'tied')).toMatchObject({ interval95: [0, 0], conclusion: 'unresolved' });
});

it('includes a genuine six-actor complete river profile with one chip behind each player', () => {
  const p = positions(6).find(x => x.id === '6-river-complete-chip-ev');
  expect(p).toBeDefined();
  const reference = compileMultiway(p!);
  expect(reference.state.remaining).toEqual([1, 1, 1, 1, 1, 1]);
  expect(reference.measurement).toBe('complete-finite-profile');
  expect(new Set(Object.values(reference.observations).map(x => x.state.actor)).size).toBe(6);
});

it.skipIf(!existsSync('output/fresh-user-repairs/independent-multiway/nine/manifest.json'))('rejects changed and removed nine-seat preflight bytes at the public worker CLI boundary when the optional historical artifact is available', async () => {
  const { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { pathToFileURL } = await import('node:url');
  const { resolve, join, dirname, basename } = await import('node:path');
  const { spawn } = await import('node:child_process');
  const temporaryRoot = resolve(tmpdir()), scratch = mkdtempSync(join(temporaryRoot, 'independent-multiway-pin-'));
  const verifyScratch = () => { if (dirname(resolve(scratch)) !== temporaryRoot || !basename(scratch).startsWith('independent-multiway-pin-')) throw new Error('Unexpected private preflight test folder.'); };
  verifyScratch();
  const runCli = (command: string[]) => new Promise<{ status: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string; timedOut: boolean }>((accept, reject) => {
    const child = spawn(process.execPath, command, { cwd: scratch, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    // This guards test-process startup, not the evaluator's policy budget.
    const guard = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, 7500);
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; }); child.stderr.on('data', chunk => { stderr += chunk; });
    child.once('error', error => { clearTimeout(guard); reject(error); });
    child.once('close', (status, signal) => { clearTimeout(guard); accept({ status, signal, stdout, stderr, timedOut }); });
  });
  try {
    const folder = join(scratch, 'output/fresh-user-repairs/independent-multiway/nine'); mkdirSync(folder, { recursive: true });
    const original = resolve('output/fresh-user-repairs/independent-multiway/nine/manifest.json');
    writeFileSync(join(folder, 'manifest.json'), readFileSync(original));
    const file = join(folder, 'complete-development-timing.json'); writeFileSync(file, '{}');
    const command = ['--max-old-space-size=512', '--import', pathToFileURL(resolve('node_modules/tsx/dist/loader.mjs')).href, resolve('scripts/independent-multiway-evaluation/run.ts'), '--worker', '--players=9', '--case=9-river-complete-chip-ev', '--seed=123'];
    const changed = await runCli(command);
    expect(changed.timedOut).toBe(false);
    expect(changed.status).toBe(1);
    expect(changed.stderr).toContain('Immutable resource preflight');
    expect(changed.stdout).toBe('');
    rmSync(file);
    const removed = await runCli(command);
    expect(removed.timedOut).toBe(false);
    expect(removed.status).toBe(1);
    expect(removed.stderr).toContain('Immutable resource preflight');
    expect(removed.stdout).toBe('');
  } finally { verifyScratch(); rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); }
}, 20000);


import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { buildManifest, verifyManifest, expectedSlots, summarize, caseIntervals, hashFile, defaultChildren, childEvidenceExtracts } from '../scripts/strategy-evaluation-suite/suite';
import { runBounded, runWorkerResult } from '../scripts/strategy-evaluation-suite/execution';

const roots: string[] = [];
function fixtureRoot(withNodeDependencies = false) {
  const root = mkdtempSync(resolve(withNodeDependencies ? process.cwd() : tmpdir(), withNodeDependencies ? '.strategy-suite-test-' : 'strategy-suite-')); roots.push(root);
  mkdirSync(resolve(root, 'src/practice'), { recursive: true });
  writeFileSync(resolve(root, 'src/practice/policy.ts'), 'unchanged');
  const children = ['river', 'earlier', 'six', 'nine'].map((key, index) => {
    const count = index < 2 ? 8 : 16;
    const path = `${key}.json`;
    writeFileSync(resolve(root, path), JSON.stringify({ schema: 'test', sourceHashes: {}, seeds: index ? Array.from({ length: 20 }, (_, i) => i + 1) : [],
      budgets: { hardCaseSeedMs: 60000 }, fixturePins: Array.from({ length: count }, (_, i) => ({ id: `${key}-${i}`,
        input: index > 1 ? { street: ['preflop', 'flop', 'turn', 'river'][Math.floor(i / 4)], objective: i % 4 < 2 ? 'chip-ev' : 'icm', stackRegime: i % 2 ? 'deep' : 'short' }
          : { street: ['preflop', 'flop', 'turn', 'turn'][Math.floor(i / 2)], objective: i % 2 ? 'icm' : 'chip-ev' },
        referenceHash: i === 0 ? null : `ref-${i}`, complete: i !== 0 })) }));
    return { key, path, kind: index === 0 ? 'river' : index === 1 ? 'earlier' : 'multiway', players: index < 2 ? 2 : index === 2 ? 6 : 9 } as const;
  });
  return { root, children };
}
afterEach(() => roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })));

it('freezes exactly48 canonical positions while retaining missing references and all20 sampled seed slots', () => {
  const { root, children } = fixtureRoot();
  const manifest = buildManifest(root, children);
  expect(manifest.positions).toHaveLength(48);
  expect(manifest.positions.filter(position => !position.referenceComplete)).toHaveLength(4);
  expect(expectedSlots(manifest, 'full')).toHaveLength(808);
  expect(expectedSlots(manifest, 'smoke')).toHaveLength(48);
  expect(manifest.budgets).toMatchObject({ smokeTotalMs: 120000, fullTotalMs: 3600000, hardCaseSeedMs: 60000, heapLimitMiBPerChild: 512 });
  expect(verifyManifest(root, manifest)).toEqual([]);
  writeFileSync(resolve(root, 'six.json'), '{}');
  expect(verifyManifest(root, manifest)).toContain('Child manifest changed: six.json');
});

it('rejects nominal48 manifests that omit a required objective/street/stack cell', () => {
  const { root, children } = fixtureRoot();
  const manifest = buildManifest(root, children);
  const duplicate = { schema: 'test', seeds: Array.from({ length: 20 }, (_, i) => i), fixturePins: manifest.positions.filter(position => position.child === 'six').map(position => position.pin) };
  duplicate.fixturePins[1].input = duplicate.fixturePins[0].input;
  writeFileSync(resolve(root, 'six.json'), JSON.stringify(duplicate));
  expect(() => buildManifest(root, children)).toThrow('matrix');
});

it('retains additional facing-bet heldouts beyond the minimum48 position requirement', () => {
  const { root, children } = fixtureRoot(), original = buildManifest(root, children);
  const pins = original.positions.filter(position => position.child === 'earlier').map(position => position.pin);
  for (const objective of ['chip-ev', 'icm']) pins.push({ id: `facing-${objective}`, input: { street: 'turn', objective, facingBet: 2 }, referenceHash: objective, complete: true });
  writeFileSync(resolve(root, 'earlier.json'), JSON.stringify({ schema: 'test', fixtures: pins, seeds: Array.from({ length: 20 }, (_, i) => i + 1) }));
  const expanded = buildManifest(root, children);
  expect(expanded.positions).toHaveLength(50);
  expect(expectedSlots(expanded, 'full')).toHaveLength(848);
});

it('retains every missing slot and refuses conditional or failed profile measurements as passes', () => {
  const { root, children } = fixtureRoot(), manifest = buildManifest(root, children);
  const report = summarize(manifest, 'full', [
    { slot: 'earlier/earlier-1/1', status: 'evaluated', completeProfile: false, independent: { completeProfileGate: false }, conditionalResponseValue: 10 },
    { slot: 'six/six-1/1', status: 'resource-exit', reason: 'Hard timeout' },
  ]);
  expect(report.expected).toBe(808);
  expect(report.rows).toHaveLength(808);
  expect(report.strata.find(stratum => stratum.stratum === 'earlier')).toMatchObject({ restrictedPassed: 0, measured: 1, missing: 159 });
  expect(report.strata.find(stratum => stratum.stratum === 'six')).toMatchObject({ restrictedPassed: 0, resourceExits: 1, missing: 319 });
  expect(report.strategyGradingSupported).toBe(false);
});

it('hard-stops a noncooperative child without requiring it to finish startup', async () => {
  const result = await runBounded(['-e', 'for(;;){}'], 100);
  expect(result.status).toBe('timeout');
  expect(result.timeoutMs).toBe(100);
  expect(result.code).not.toBe(0);
}, 20000);

it('preserves stdout and stderr emitted by a finite failed worker', async () => {
  const result = await runBounded(['-e', "process.stdout.write('started');process.stderr.write('diagnostic');process.exitCode=7"], 5000);
  expect(result.status).toBe('finished');
  expect(result.code).toBe(7);
  expect(result.stdout).toBe('started');
  expect(result.stderr).toBe('diagnostic');
  expect(result.stdoutTruncated).toBe(false);
}, 20000);

it('retains a large complete worker JSON result instead of silently trimming its opening bytes', async () => {
  const result = await runBounded(['-e', "process.stdout.write(JSON.stringify({status:'evaluated',records:'x'.repeat(400000)}))"], 3000);
  expect(result.code).toBe(0);
  expect(JSON.parse(result.stdout).records).toHaveLength(400000);
  expect(result.stdoutTruncated).toBe(false);
});

it('retains partial worker files as failed evidence and continues through every requested slot', async () => {
  const { root } = fixtureRoot(), results = [];
  for (const [index, worker] of ['for(;;){}', 'process.exit(7)', 'process.exit(0)'].entries()) {
    const path = resolve(root, `${index}.json`);
    // Partial evidence is a given, independent of whether a timed-out child gets
    // CPU time to start. The worker cannot turn this file into a valid result.
    writeFileSync(path, '{"status":');
    results.push(await runWorkerResult(['-e', worker], index === 0 ? 150 : 5000, root, path));
    expect(readFileSync(path, 'utf8')).toBe('{"status":');
  }
  expect(results).toHaveLength(3);
  expect(results.map(result => result.failure?.status)).toEqual(['resource-exit', 'incomplete', 'incomplete']);
  expect(results.every(result => result.observed === undefined)).toBe(true);
  expect(results[0].execution.status).toBe('timeout');
  expect(results[0].failure?.resultReadError).toBeUndefined();
  expect(results[1].execution).toMatchObject({ status: 'finished', code: 7 });
  expect(results[1].failure?.resultReadError).toBeUndefined();
  expect(results[2].execution).toMatchObject({ status: 'finished', code: 0 });
  expect(results[2].failure?.resultReadError).toContain('JSON');
}, 20000);

it('extracts aggregate child evidence with its own schema and parent hashes while retaining missing rows', () => {
  const { root, children } = fixtureRoot(), manifest = buildManifest(root, children), summary = summarize(manifest, 'full', []);
  const extracts = childEvidenceExtracts(manifest, { ...summary, mode: 'full', manifestHash: 'aggregate-manifest', evaluatedAt: '2026-11-12' }, 'parent-report', 'report.json');
  const earlier = extracts.find(extract => extract.child.key === 'earlier')!;
  expect(earlier.schema).toBe('riverlab.aggregate-child-evidence.v1');
  expect(earlier.parentReport).toMatchObject({ sha256: 'parent-report', manifestHash: 'aggregate-manifest' });
  expect(earlier.rows).toHaveLength(160);
  expect(earlier.rows.every((row: { status: string }) => row.status === 'missing')).toBe(true);
  expect(earlier.child.hash).toBe(manifest.children.find(child => child.key === 'earlier')!.hash);
});

it('requires an explicit CLI mode instead of launching any evaluation by default', async () => {
  const result = await runBounded(['--max-old-space-size=512', '--import', 'tsx', 'scripts/strategy-evaluation-suite/run.ts'], 5000);
  expect(result.code).not.toBe(0);
  expect(result.stderr).toContain('Explicit mode required');
  expect(result.stdout).toBe('');
});

it('rejects source drift even when the child manifest itself remains unchanged', () => {
  const { root, children } = fixtureRoot();
  const original = buildManifest(root, children), pins = original.positions.filter(position => position.child === 'river').map(position => position.pin);
  writeFileSync(resolve(root, 'river.json'), JSON.stringify({ schema: 'test', fixturePins: pins, sourceHashes: { 'src/practice/policy.ts': hashFile(resolve(root, 'src/practice/policy.ts')) } }));
  const frozen = buildManifest(root, children);
  expect(verifyManifest(root, frozen)).toEqual([]);
  writeFileSync(resolve(root, 'src/practice/policy.ts'), 'changed');
  expect(verifyManifest(root, frozen)).toEqual(['Source changed: src/practice/policy.ts']);
});

it('rejects a child development artifact changed after the development CLI records its hash', async () => {
  const { root, children } = fixtureRoot(true);
  const writeAt = (path: string, value: unknown) => { const target = resolve(root, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, typeof value === 'string' ? value : JSON.stringify(value)); };
  const feasibility = 'output/fresh-user-repairs/independent-profile/development-feasibility.json';
  writeAt(feasibility, { developmentOnly: true });
  for (const [index, spec] of defaultChildren.entries()) {
    const child = JSON.parse(readFileSync(resolve(root, children[index].path), 'utf8'));
    if (spec.kind === 'earlier') child.developmentFeasibilityHash = hashFile(resolve(root, feasibility));
    writeAt(spec.path, child);
    if (spec.kind === 'multiway') writeAt(spec.path.replace('manifest.json', 'development.json'), { mode: '--development', manifestHash: hashFile(resolve(root, spec.path)), results: [] });
  }
  writeAt('output/fresh-user-repairs/baseline/src/practice/policy.ts', 'unchanged');
  writeAt('docs/validation/practice-candidate-scope-2026-11-12.json', { policySources: { 'src/practice/policy.ts': hashFile(resolve(root, 'src/practice/policy.ts')) }, scope: { strategyGrading: false }, policyBudget: { passes: 32 } });
  for (const source of ['suite.ts', 'execution.ts', 'run.ts']) writeAt(`scripts/strategy-evaluation-suite/${source}`, 'test fixture source');
  writeAt('scripts/strategy-evaluation-suite/river-worker.ts', "console.log(JSON.stringify({id:'development-known-winner',status:'evaluated'}));");
  const cli = resolve('scripts/strategy-evaluation-suite/run.ts');
  const development = await runBounded(['--import', 'tsx', cli, '--development'], 5000, root);
  expect(development.code).toBe(0);
  writeAt('output/fresh-user-repairs/independent-multiway/six/development.json', { mode: '--development', results: [{ changed: true }] });
  const freeze = await runBounded(['--import', 'tsx', cli, '--freeze'], 5000, root);
  expect(freeze.code).not.toBe(0);
  expect(freeze.stderr).toContain('Development evidence changed since baseline');
  expect(existsSync(resolve(root, 'output/fresh-user-repairs/evaluation-suite/manifest.json'))).toBe(false);
});

it('requires complete profiles and20 seeds for a per-case policy-seed interval', () => {
  const { root, children } = fixtureRoot(), manifest = buildManifest(root, children);
  const position = manifest.positions.find(position => position.key === 'earlier/earlier-1')!;
  position.pin.input = { objective: 'chip-ev', stack: 3 }; position.pin.scales = [4, 4];
  const results = position.seeds.map(seed => ({ slot: `${position.key}/${seed}`, seed, status: 'evaluated', completeProfile: true, independent: { gains: [0.1, 0.2], completeProfileGate: true } }));
  const full = caseIntervals(manifest, results).find(row => row.position === position.key)!;
  expect(full.players[0]).toMatchObject({ samples: 20, meanGain: 0.10000000000000002 });
  expect(full.players[0].interval95).toHaveLength(2);
  const partial = caseIntervals(manifest, results.slice(1)).find(row => row.position === position.key)!;
  expect(partial.players[0].interval95).toBeNull();
  const fake = summarize(manifest, 'smoke', [{ ...results[0], completeProfile: false }]);
  expect(fake.strata.find(stratum => stratum.stratum === 'earlier')!.restrictedPassed).toBe(0);
});

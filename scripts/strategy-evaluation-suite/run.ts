import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { cpus, totalmem } from 'node:os';
import { buildManifest, caseIntervals, childEvidenceExtracts, defaultChildren, expectedSlots, hashFile, readJson, summarize, verifyManifest } from './suite';
import type { Json, SuiteManifest } from './suite';
import { runBounded, runWorkerResult } from './execution';

const root = process.cwd(), output = resolve(root, 'output/fresh-user-repairs/evaluation-suite');
const mode = process.argv[2], allowed = ['--inspect', '--development', '--freeze', '--verify', '--collect', '--read', '--smoke', '--full'];
if (!allowed.includes(mode)) throw new Error('Explicit mode required: --inspect|--development|--freeze|--verify|--collect|--read|--smoke|--full. Full evaluation is never implicit.');
mkdirSync(output, { recursive: true });
const manifestPath = resolve(output, 'manifest.json'), developmentPath = resolve(output, 'development.json');
const candidatePath = 'docs/validation/practice-candidate-scope-2026-11-12.json';
const write = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
function evidencePins() {
  const candidate = readJson(resolve(root, candidatePath));
  const baseline = Object.entries(candidate.policySources).map(([path, expected]) => {
    const current = hashFile(resolve(root, path)), historical = hashFile(resolve(root, 'output/fresh-user-repairs/baseline', path));
    return { path, expected, current, historical, unchanged: current === historical && current === expected };
  });
  if (baseline.some(pin => !pin.unchanged)) throw new Error('Shipped-default baseline/candidate production policy hashes differ. Declare a new candidate before evaluation.');
  return { candidate: { path: candidatePath, hash: hashFile(resolve(root, candidatePath)), scope: candidate.scope, policyBudget: candidate.policyBudget }, baseline };
}
function assertReady(manifest: SuiteManifest & Json) {
  const errors = verifyManifest(root, manifest);
  if (existsSync(manifestPath) && (!existsSync(resolve(output, 'manifest.sha256')) || hashFile(manifestPath) !== readFileSync(resolve(output, 'manifest.sha256'), 'utf8').trim())) errors.push('Aggregate manifest digest mismatch.');
  if (manifest.positions.length < 48 || manifest.budgets.smokeTotalMs !== 120000 || manifest.budgets.fullTotalMs !== 3600000
    || manifest.budgets.hardCaseSeedMs !== 60000 || manifest.budgets.heapLimitMiBPerChild !== 512) errors.push('Frozen aggregate denominator/resource limits changed.');
  for (const pin of manifest.frozenFiles ?? []) if (!existsSync(resolve(root, pin.path)) || hashFile(resolve(root, pin.path)) !== pin.hash) errors.push(`Frozen evidence/source changed: ${pin.path}`);
  evidencePins();
  if (errors.length) throw new Error(errors.join('\n'));
}
const sourcePaths = ['suite.ts', 'execution.ts', 'run.ts', 'river-worker.ts'].map(path => `scripts/strategy-evaluation-suite/${path}`);
function manifestNow() { return buildManifest(root); }
function jsonOutput(stdout: string): Json | undefined {
  const line = stdout.trim().split('\n').reverse().find(line => line.trim().startsWith('{'));
  try { return line ? JSON.parse(line) : undefined; } catch { return undefined; }
}
if (mode === '--inspect') {
  const children = defaultChildren.map(child => ({ ...child, present: existsSync(resolve(root, child.path)) }));
  const result = { schema: 'riverlab.suite-readiness.v1', status: children.every(child => child.present) ? 'ready-to-verify' : 'partial', requiredPositions: 48, children,
    note: 'No references prepared or policy evaluated. Missing canonical manifests prevent aggregate freezing; v1conditional stress is ancillary.' };
  write(resolve(output, 'readiness.json'), result); console.log(JSON.stringify(result));
} else if (mode === '--development') {
  const started = performance.now(), manifest = manifestNow(), errors = verifyManifest(root, manifest); if (errors.length) throw new Error(errors.join('\n'));
  const evidence = evidencePins(), dependencies = [
    'output/fresh-user-repairs/independent-profile/development-feasibility.json',
    'output/fresh-user-repairs/independent-multiway/six/development.json',
    'output/fresh-user-repairs/independent-multiway/nine/development.json',
  ].map(path => {
    if (!existsSync(resolve(root, path))) throw new Error(`Development baseline required before held-out: ${path}`);
    const artifact = readJson(resolve(root, path));
    if (path.includes('independent-multiway')) {
      const key = path.includes('/six/') ? 'six' : 'nine', child = manifest.children.find(child => child.key === key)!;
      if (artifact.mode !== '--development' || artifact.manifestHash !== child.hash) throw new Error(`Development evidence not bound to current child manifest: ${path}`);
    } else if (hashFile(resolve(root, path)) !== readJson(resolve(root, defaultChildren[1].path)).developmentFeasibilityHash) throw new Error('Earlier-street development feasibility hash mismatch.');
    const prefix = path.includes('independent-profile') ? 'scripts/independent-profile-evaluation/' : 'scripts/independent-multiway-evaluation/';
    for (const [source, hash] of Object.entries(artifact.sourceHashes ?? {})) {
      const sourcePath = source.includes('/') ? source : prefix + source;
      if (hashFile(resolve(root, sourcePath)) !== hash) throw new Error(`Development source changed: ${sourcePath}`);
    }
    for (const [source, hash] of Object.entries(artifact.policySources ?? {})) if (typeof hash === 'string' && hashFile(resolve(root, source)) !== hash) throw new Error(`Development policy changed: ${source}`);
    return { path, hash: hashFile(resolve(root, path)), artifact };
  });
  const execution = await runBounded(['--max-old-space-size=512', '--import', 'tsx', 'scripts/strategy-evaluation-suite/river-worker.ts', 'development-known-winner', 'development'], 60000, root);
  const river = jsonOutput(execution.stdout);
  const report = { schema: 'riverlab.suite-development.v1', evaluatedAt: new Date().toISOString(), ...evidence, dependencies, river, execution,
    sourceHashes: Object.fromEntries(sourcePaths.map(path => [path, hashFile(resolve(root, path))])), children: manifest.children.map(child => ({ key: child.key, hash: child.hash })),
    status: execution.status === 'finished' && execution.code === 0 && river?.status === 'evaluated' ? 'recorded' : 'partial', elapsedMs: performance.now() - started,
    note: 'Current unchanged policy evaluated only on separate development inputs. Pre-existing child development outputs retain their original timestamps and source provenance. No tuning performed.' };
  write(developmentPath, report); console.log(JSON.stringify({ path: developmentPath, status: report.status, elapsedMs: report.elapsedMs }));
  if (report.status !== 'recorded') process.exitCode = 2;
} else if (mode === '--freeze') {
  if (existsSync(manifestPath)) throw new Error('Aggregate manifest already frozen. Preserve this output and use a new declared version rather than overwrite.');
  const started = performance.now(), manifest = manifestNow(), evidence = evidencePins(), development = readJson(developmentPath);
  if (development.status !== 'recorded') throw new Error('Record development baseline before aggregate held-out invocation.');
  for (const [path, hash] of Object.entries(development.sourceHashes)) if (hashFile(resolve(root, path)) !== hash) throw new Error(`Suite sources changed since development baseline: ${path}`);
  for (const child of manifest.children) if (!development.children.some((pin: Json) => pin.key === child.key && pin.hash === child.hash)) throw new Error('Child manifest changed since development baseline.');
  for (const dependency of development.dependencies) if (!existsSync(resolve(root, dependency.path)) || hashFile(resolve(root, dependency.path)) !== dependency.hash) {
    throw new Error(`Development evidence changed since baseline: ${dependency.path}. Run --development again before freezing.`);
  }
  const frozenFiles = [...sourcePaths, candidatePath, 'output/fresh-user-repairs/evaluation-suite/development.json', ...development.dependencies.map((dependency: Json) => dependency.path)]
    .map(path => ({ path, hash: hashFile(resolve(root, path)) }));
  const snapshotPaths = [...new Set([...sourcePaths, candidatePath, ...manifest.children.flatMap(child => Object.keys(child.sourceHashes))])];
  for (const path of snapshotPaths) {
    const target = resolve(output, 'source-snapshot', path); mkdirSync(dirname(target), { recursive: true }); copyFileSync(resolve(root, path), target);
  }
  for (const child of manifest.children) {
    copyFileSync(resolve(root, child.path), resolve(output, `${child.key}.manifest.json`));
    for (const path of Object.keys(child.evidenceHashes)) {
      const target = resolve(output, 'child-evidence', child.key, basename(path)); mkdirSync(dirname(target), { recursive: true }); copyFileSync(resolve(root, path), target);
    }
  }
  const result = { ...manifest, ...evidence, frozenFiles, preparationElapsedMs: performance.now() - started,
    sourceSnapshot: 'output/fresh-user-repairs/evaluation-suite/source-snapshot',
    preparationScope: 'Aggregate pinning/read verification only; independent reference generation is separately budgeted in child manifests. No held-out policy invoked.' };
  assertReady(result); if (result.preparationElapsedMs > manifest.budgets.referencePreparationTotalMs) throw new Error('Aggregate reference pinning budget exhausted.');
  write(manifestPath, result); writeFileSync(resolve(output, 'manifest.sha256'), hashFile(manifestPath) + '\n');
  console.log(JSON.stringify({ manifest: manifestPath, hash: hashFile(manifestPath), positions: result.positions.length }));
} else if (mode === '--read') {
  const name = process.argv[3] ?? 'full'; if (!['full', 'smoke', 'historical', 'development'].includes(name)) throw new Error('Read full|smoke|historical|development.');
  const report = readJson(resolve(output, `${name}.json`)); console.log(JSON.stringify({ status: report.status, strata: report.strata, expected: report.expected, strategyGradingSupported: report.strategyGradingSupported, path: resolve(output, `${name}.json`) }));
} else {
  const manifest = readJson(manifestPath) as SuiteManifest & Json; assertReady(manifest);
  if (mode === '--verify') console.log(JSON.stringify({ status: 'verified', manifestHash: hashFile(manifestPath), positions: manifest.positions.length, productionPolicyUnchanged: true }));
  else if (mode === '--collect') {
    const historical = manifest.children.flatMap(child => ['smoke', 'full'].map(mode => {
      const path = resolve(dirname(resolve(root, child.path)), `${mode}.json`);
      if (!existsSync(path)) return { child: child.key, mode, status: 'missing', path };
      const report = readJson(path), matched = report.manifestHash === child.hash;
      return { child: child.key, mode, path, hash: hashFile(path), manifestMatches: matched, status: matched ? 'historical-retained' : 'historical-mismatch', report };
    }));
    const report = { schema: 'riverlab.suite-historical.v1', collectedAt: new Date().toISOString(), manifestHash: hashFile(manifestPath), historical,
      ...summarize(manifest, 'full', []), note: 'Child outputs predate aggregate freeze or were independently invoked. Retained verbatim as historical evidence; not fabricated as aggregate-held-out runs or an independent baseline/candidate comparison.' };
    write(resolve(output, 'historical.json'), report); console.log(JSON.stringify({ path: resolve(output, 'historical.json'), status: report.status, children: historical.map(({ report: _report, ...item }) => item) }));
  } else {
    const runMode = mode === '--smoke' ? 'smoke' : 'full', started = performance.now(), totalMs = runMode === 'smoke' ? manifest.budgets.smokeTotalMs : manifest.budgets.fullTotalMs;
    const directory = resolve(output, 'runs', `${new Date().toISOString().replace(/[:.]/g, '-')}-${runMode}`); mkdirSync(directory, { recursive: true });
    const results: Json[] = [], slots = expectedSlots(manifest, runMode);
    for (const slot of slots) {
      const remaining = totalMs - (performance.now() - started), position = slot.position;
      const caseDirectory = resolve(directory, position.child, position.id); mkdirSync(caseDirectory, { recursive: true });
      let result: Json;
      if (remaining <= 0 || position.pin.disposition?.startsWith('resource') || !position.referenceComplete) {
        result = { id: position.id, seed: slot.seed, status: remaining <= 0 || position.pin.disposition?.startsWith('resource') ? 'resource-exit' : 'reference-unavailable', completeProfile: false, completeProfileGate: 'not-evaluated',
          reason: remaining <= 0 ? 'Aggregate whole-run wall budget exhausted.' : position.pin.resourceReason ?? position.pin.error ?? 'Incomplete independent reference; no numeric comparison.', referenceHash: position.pin.referenceHash };
      } else {
        assertReady(manifest);
        const args = position.kind === 'river' ? ['scripts/strategy-evaluation-suite/river-worker.ts', position.id, runMode]
          : position.kind === 'earlier' ? ['scripts/independent-profile-evaluation/seed-worker.ts', position.id, String(slot.seed), caseDirectory]
          : ['scripts/independent-multiway-evaluation/run.ts', `--players=${position.players}`, `--case=${position.id}`, `--seed=${slot.seed}`, '--worker'];
        const resultPath = resolve(caseDirectory, `${slot.seed}.json`);
        const { execution, observed, failure } = await runWorkerResult(['--max-old-space-size=512', '--import', 'tsx', ...args], Math.min(manifest.budgets.hardCaseSeedMs, remaining), root,
          position.kind === 'earlier' ? resultPath : undefined, manifest.budgets.maxChildStdoutBytes);
        result = failure ?? (!observed || observed.id !== position.id || (slot.seed !== null && observed.seed !== slot.seed)
          ? { status: 'incomplete', reason: 'Missing/mismatched child result identity.' } : observed);
        if (result.status === 'resource-incomplete') result = { ...result, childStatus: result.status, status: 'resource-exit' };
        const stdoutPath = resolve(caseDirectory, `${slot.seed ?? 'deterministic'}.stdout.json`); writeFileSync(stdoutPath, execution.stdout);
        result.execution = { ...execution, stdout: undefined, stdoutPath };
        if (result.status === 'evaluated' && result.referenceHash !== position.pin.referenceHash) result = { ...result, status: 'incomplete', reason: 'Child result differs from the frozen independent reference hash.' };
        if (result.status === 'evaluated' && ((result.units && result.units !== position.pin.units) || (result.baseline && result.baseline !== position.pin.baseline))) result = { ...result, status: 'incomplete', reason: 'Child result units or baseline differ from the pinned reference.' };
        let recordRows: Json[] = [];
        try { recordRows = result.records ?? (result.rowsPath ? readFileSync(result.rowsPath, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)) : []); if (!Array.isArray(recordRows)) throw new Error('Worker diagnostic rows must be an array.'); }
        catch (error) { recordRows = []; result = { ...result, status: 'incomplete', reason: 'Worker diagnostics unreadable; raw evidence retained.', recordReadError: error instanceof Error ? error.message : String(error) }; }
        const policies = recordRows.flatMap(row => row && typeof row === 'object' && row.record ? [row.record] : []);
        const diagnostics = (key: string) => {
          const values = policies.flatMap(record => Number.isFinite(record[key]) ? [Number(record[key])] : []);
          return values.length ? { observed: values.length, minimum: Math.min(...values), maximum: Math.max(...values), mean: values.reduce((sum, value) => sum + value, 0) / values.length } : null;
        };
        result.diagnostics = { policyQueries: policies.length, continuationFallback: diagnostics('fallback'), rangeCoverage: diagnostics('rangeCoverage'), queryLatencyMs: diagnostics('elapsedMs'), passes: diagnostics('passes') };
        if (!result.actionComparisons && result.independent?.actionValues) {
          result.actionComparisons = Object.entries(result.independent.actionValues as Record<string, Record<string, number>>).flatMap(([informationSet, values]) => {
            const actions = Object.keys(values);
            return actions.flatMap((left, index) => actions.slice(index + 1).map(right => {
              const gap = values[left] - values[right];
              return { informationSet, left, right, gap, interval95: [gap, gap], halfWidth: 0, resolved: gap !== 0,
                method: 'Exact declared finite-world action values conditional on the frozen profile. Zero-width finite-game interval; not full-deck or ordinary-play uncertainty.',
                scope: result.measurement ?? 'complete-finite-profile', strategyGradingApplicable: false };
            }));
          });
        }
        const changed = verifyManifest(root, manifest); if (changed.length) result = { ...result, status: 'incomplete', reason: changed.join('; ') };
      }
      result = { ...result, id: position.id, seed: slot.seed, slot: slot.key, referenceComplete: position.referenceComplete, policyScope: position.kind === 'river' ? 'standalone-exact-river' : 'actual-default32-practice' };
      const rawPath = resolve(caseDirectory, `${slot.seed ?? 'deterministic'}.suite.json`); write(rawPath, result);
      // Large policy diagnostics stay in the per-case raw artifact, keeping parent heap bounded.
      if (result.records) { result = { ...result, records: undefined, recordsCount: result.records.length, rawPath }; }
      results.push(result);
      if (results.length % 20 === 0) console.log(JSON.stringify({ completedSlots: results.length, expected: slots.length, elapsedMs: performance.now() - started }));
    }
    const summary = summarize(manifest, runMode, results);
    const report = { schema: 'riverlab.independent-suite-report.v1', mode: runMode, manifestHash: hashFile(manifestPath), ...summary, caseIntervals: caseIntervals(manifest, results),
      evaluatedAt: new Date().toISOString(), command: process.argv, runtime: process.version, platform: process.platform, architecture: process.arch,
      cpu: cpus()[0]?.model, logicalCpus: cpus().length, physicalMemoryBytes: totalmem(), peakParentRssKiB: process.resourceUsage().maxRSS,
      budgets: manifest.budgets, actualWholeRunLimitMs: totalMs, elapsedMs: performance.now() - started, rawDirectory: directory, childExtractDirectory: resolve(directory, 'extracts'),
      baseline: manifest.baseline, candidate: manifest.candidate, procedure: manifest.procedure,
      gaps: ['Ordinary-support strategy references unavailable.', 'Historical standalone river reports do not evaluate the practice32 policy.', 'Earlier-street and multiway reference/resource exits remain in the denominator.'] };
    const uniqueReportPath = resolve(directory, 'report.json'); write(uniqueReportPath, report); write(resolve(output, `${runMode}.json`), report);
    mkdirSync(report.childExtractDirectory, { recursive: true });
    for (const extract of childEvidenceExtracts(manifest, report, hashFile(uniqueReportPath), uniqueReportPath)) write(resolve(report.childExtractDirectory, `${extract.child.key}.json`), extract);
    writeFileSync(resolve(output, `${runMode}.md`), `# Independent evaluation suite (${runMode})\n\nStatus: partial. Strategy grading unsupported.\n\n${manifest.positions.length} canonical positions; ${report.expected} required case/seed slots. Elapsed ${(report.elapsedMs / 1000).toFixed(2)} seconds.\n\n| Stratum | Positions | Slots | Measured | Restricted gate passes | Resource exits | Reference gaps | Missing | Errors |\n| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n${report.strata.map(row => `| ${row.stratum} | ${row.positions} | ${row.expected} | ${row.measured} | ${row.restrictedPassed} | ${row.resourceExits} | ${row.referenceUnavailable} | ${row.missing} | ${row.failures} |`).join('\n')}\n\nRiver scope: standalone exact200/10000updates, separate from quick3000/practice32. Sampled policy scope: actual default32.\n\nRaw results include all per-case records, child exits, source pins, limits, seeds and hardware. ${report.claim}\n`);
    console.log(JSON.stringify({ path: resolve(output, `${runMode}.json`), status: report.status, strata: report.strata, elapsedMs: report.elapsedMs })); process.exitCode = 2;
  }
}

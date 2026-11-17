import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync, readdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { heldOutPositions } from './fixtures';
import { compileProfile, referencePlan } from './reference';
import { ProfileResourceError } from './contract';
import { spawnBounded, runBoundedResult } from './execution';
import { controls } from './controls';
import { digest } from '../independent-evaluation/river-reference';

const mode = process.argv[2], output = resolve('output/fresh-user-repairs/independent-profile');
if (!['--prepare', '--smoke', '--full'].includes(mode)) throw new Error('Use --prepare|--smoke|--full. Exit2 retains partial/resource or failed restricted gates; exit1 is correctness/source failure.');
mkdirSync(output, { recursive: true });
if (mode === '--prepare' && !process.argv.includes('--bounded-prepare-child')) {
  const execution = await spawnBounded(['--max-old-space-size=512', '--import', 'tsx', 'scripts/independent-profile-evaluation/run.ts', '--prepare', '--bounded-prepare-child', ...process.argv.slice(3)], 120000);
  console.log(execution.stdout);
  if (execution.status !== 'finished' || execution.code !== 0) {
    writeFileSync(resolve(output, 'preparation-failure.json'), JSON.stringify({ status: execution.status === 'timeout' ? 'resource-exit' : 'incomplete', hardLimitMs: 120000, execution }, null, 2) + '\n');
    process.exitCode = execution.status === 'timeout' ? 2 : 1;
  }
  process.exit(process.exitCode ?? 0);
}
const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const files = ['contract.ts', 'fixtures.ts', 'reference.ts', 'contestant.ts', 'execution.ts', 'seed-worker.ts', 'feasibility.ts', 'controls.ts', 'run.ts'].map(file => `scripts/independent-profile-evaluation/${file}`);
const reused = ['scripts/independent-earlier-evaluation/contract.ts', 'scripts/independent-earlier-evaluation/profile.ts', 'scripts/independent-earlier-evaluation/reference.ts', 'scripts/independent-evaluation/river-reference.ts'];
const production = ['src/practice/policy.ts', 'src/practice/policy-prior.ts', 'src/practice/belief.ts', 'src/solver/session-solver.ts', 'src/solver/outcome-cfr.ts', 'src/solver/holdem.ts', 'src/solver/cards.ts', 'src/solver/icm.ts', 'src/solver/game.ts', 'src/domain/range.ts', 'src/solver/node-strategy.ts', 'src/solver/cfr.ts'];
const candidateScopePath = 'docs/validation/practice-candidate-scope-2026-11-12.json';
const allSourceHashes = Object.fromEntries([...files, ...reused, ...production, candidateScopePath].map(file => [file, hashFile(file)]));
const feasibilityPath = resolve(output, 'development-feasibility.json'), feasibility = JSON.parse(readFileSync(feasibilityPath, 'utf8'));
if (feasibility.sourceHashes['contestant.ts'] !== allSourceHashes['scripts/independent-profile-evaluation/contestant.ts'] || feasibility.sourceHashes['reference.ts'] !== allSourceHashes['scripts/independent-profile-evaluation/reference.ts']) throw new Error('Development timing source mismatch; rerun feasibility before preparation.');
// Timing varies with machine load. Retain every matching-source development
// observation and use the maximum, rather than choosing a favourable rerun.
const historyPath = resolve(output, 'feasibility-history');
const timingObservations = [feasibilityPath, ...(existsSync(historyPath) ? readdirSync(historyPath).filter(file => file.endsWith('.json')).map(file => resolve(historyPath, file)) : [])]
  .flatMap(path => {
    const observation = JSON.parse(readFileSync(path, 'utf8'));
    return observation.developmentOnly && observation.queries === 180 && Number.isFinite(observation.msPerQuery) && observation.msPerQuery > 0
      && observation.sourceHashes?.['contestant.ts'] === feasibility.sourceHashes['contestant.ts'] && observation.referenceHash === feasibility.referenceHash
      ? [{ path, sha256: hashFile(path), msPerQuery: observation.msPerQuery }] : [];
  });
const conservativeMsPerQuery = Math.max(...timingObservations.map(observation => observation.msPerQuery));
const manifestPath = resolve(output, 'manifest.json');
if (mode === '--prepare') {
  if (existsSync(manifestPath)) {
    const history = resolve(output, 'history', hashFile(manifestPath)); mkdirSync(history, { recursive: true });
    for (const file of ['manifest.json', 'smoke.json', 'full.json']) if (existsSync(resolve(output, file))) copyFileSync(resolve(output, file), resolve(history, file));
  }
  const fixtures = heldOutPositions.map(position => {
    const plan = referencePlan(position), projectedMs = plan.informationSets * conservativeMsPerQuery * 1.25;
    try {
      const reference = compileProfile(position);
      return { id: position.id, input: position, plan, gameHash: reference.gameHash, referenceHash: reference.referenceHash, referenceComplete: true,
        actorsWithChoices: [0, 1], units: reference.units, baseline: reference.baseline, scales: reference.scales, startingPot: reference.startingPot,
        chance: 'Every ordered remaining-deck runout, uniform conditional on the two declared singleton ranges and public board; exactly matches production full-deck sampling.',
        projectedMsPerSeedWith25PercentMargin: projectedMs, disposition: projectedMs <= 60000 ? 'execute' : 'resource-projected',
        resourceReason: projectedMs <= 60000 ? undefined : 'Development-derived actual-query projection exceeds the hard60-second per-seed limit. Candidate profile is not manufactured or partially scored.' };
    } catch (error) {
      return { id: position.id, input: position, plan, gameHash: digest(position), referenceHash: digest({ position, plan, incomplete: true }), referenceComplete: false,
        disposition: 'resource-structural', resourceReason: error instanceof Error ? error.message : String(error), resourceCounts: error instanceof ProfileResourceError ? error.counts : undefined,
        projectedMsPerSeedWith25PercentMargin: projectedMs };
    }
  });
  const seedSourceArg = process.argv.find(arg => arg.startsWith('--preserve-seeds='));
  const seedSourcePath = seedSourceArg ? resolve(seedSourceArg.slice('--preserve-seeds='.length)) : undefined;
  const seedSource = seedSourcePath ? JSON.parse(readFileSync(seedSourcePath, 'utf8')) : undefined;
  if (seedSource && (seedSource.seeds.length !== 20 || new Set(seedSource.seeds).size !== 20
    || seedSource.seeds.some((seed: number) => !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    || JSON.stringify(seedSource.fixtures.map((fixture: any) => fixture.input)) !== JSON.stringify(heldOutPositions))) throw new Error('Seed preservation requires all20 distinct original seeds and identical full fixture inputs.');
  const seeds = new Set<number>(seedSource?.seeds ?? []); while (seeds.size < 20) seeds.add(randomBytes(4).readUInt32LE());
  const manifest = { schema: 'independent.complete-profile-manifest.v1', preparedAt: new Date().toISOString(), allSourceHashes,
    candidateScopePath, candidateScopeHash: allSourceHashes[candidateScopePath], policySources: Object.fromEntries(production.map(path => [path, allSourceHashes[path]])), fixtures, seeds: [...seeds],
    seedOrigin: seedSourcePath ? { method: 'All20 original predeclared seeds retained for an orchestration-only correction; no seed selection or policy tuning.', manifestPath: seedSourcePath, manifestHash: hashFile(seedSourcePath) }
      : { method: '20 independent cryptographic random32-bit policy seeds selected before held-out evaluation.' },
    developmentFeasibilityHash: hashFile(feasibilityPath), developmentFeasibility: feasibility, timingObservations, conservativeMsPerQuery,
    budgets: { preparationTotalMs: 120000, preparationParentEnforced: true, smokeTotalMs: 120000, fullTotalMs: 3600000, hardCaseSeedMs: 60000, heapLimitMiBPerChild: 512, maxQueriesPerSeed: 10000, maxWorldsPerCase: 2500, projectionMargin: 1.25 },
    reference: { version: 'independent-complete-profile-v2', license: 'CC0-1.0', origin: 'Separately authored integer betting/chance/settlement,13independent subset ranker and14independent information-set best response/ICM; production only contestant-side.' },
    gates: { deterministicAccountingTolerance: 1e-9, integerChipAgreement: 'exact', perPlayerGainFraction: 0.01, perCaseAll20SeedsMustPass: true,
      actionComparisonUncertainty: 'Exact full-chance finite-profile evaluation has zero-width intervals; tied action gaps remain unresolved.' },
    singletonBayesProof: 'Actual computePolicy fresh public root starts with strictly positive initial policy; its first average update makes every public action likelihood positive. Require32public root updates (rootVisits64-privatepasses32), actual privatepasses32, positive returned probabilities and actual selected-action posterior agreement. On singleton public range support every positive action leaves weights exactly1. Audited development recomputes actual public solves/Bayes for every action and checks identical posterior/query hashes and policies.',
    fullChanceCounts: { preflop: 'C(48,3)*45*44=34,246,080 sequences; no substitution by finite sampled support.', flop: '45*44=1,980 ordered turn/river sequences.', turn: '44rivers.' },
    denominator: { originalRequiredPositions: 8, additionalFacingBetPositions: 2, requiredPositions: heldOutPositions.length, fullSeedsPerPosition: 20, fullExpected: heldOutPositions.length * 20 },
    gaps: ['Preflop complete-profile references exceed declared materialization limits and remain numerically explicit resource exits.',
      'Flop actual-query execution is omitted only where the predeclared development projection exceeds the hard per-seed limit; complete references and all20missing candidate slots remain in the denominator.',
      'Measured profiles cover one-chip checking roots and three-chip facing-bet roots with short-raise/call/fold choices, followed by one-chip river play, using singleton public ranges. Ordinary-support strategy, broader betting trees and full MTT play remain unvalidated.',
      'Original v1finite-chance/all-in outputs are unchanged restricted stress evidence and are not product strategy-quality pass/fail evidence. Ticket14remains partial while required full-profile cases are unsupported.'] };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'prepared-before-held-out-policy-evaluation', manifestHash: hashFile(manifestPath), cases: fixtures.map(fixture => ({ id: fixture.id, disposition: fixture.disposition, requiredInfosets: fixture.plan.informationSets })) }));
} else {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (JSON.stringify(manifest.allSourceHashes) !== JSON.stringify(allSourceHashes) || manifest.developmentFeasibilityHash !== hashFile(feasibilityPath)) throw new Error('Pinned sources/development timing changed; declare a new run before evaluating.');
  for (const observation of manifest.timingObservations) if (hashFile(observation.path) !== observation.sha256) throw new Error('Pinned development timing observation changed.');
  const started = performance.now(), totalMs = mode === '--smoke' ? manifest.budgets.smokeTotalMs : manifest.budgets.fullTotalMs;
  const seeds: number[] = mode === '--smoke' ? manifest.seeds.slice(0, 1) : manifest.seeds, results: Record<string, any>[] = [];
  const controlsResult = controls();
  for (const fixture of manifest.fixtures) {
    const directory = resolve(output, mode === '--smoke' ? 'smoke' : 'full', fixture.id); mkdirSync(directory, { recursive: true });
    for (const seed of seeds) {
      let result: Record<string, any>;
      const remaining = totalMs - (performance.now() - started), resultPath = resolve(directory, `${seed}.json`);
      if (fixture.disposition !== 'execute' || remaining <= 0) {
        result = { id: fixture.id, seed, status: 'resource-exit', completeProfile: false, completeProfileGate: 'not-evaluated', reason: remaining <= 0 ? 'Total budget exhausted.' : fixture.resourceReason,
          referenceComplete: fixture.referenceComplete, referenceHash: fixture.referenceHash, requiredCounts: fixture.plan, projectedMs: fixture.projectedMsPerSeedWith25PercentMargin, hardLimitMs: manifest.budgets.hardCaseSeedMs, queries: 0 };
        writeFileSync(resultPath, JSON.stringify(result, null, 2) + '\n');
      } else {
        // A launch failure must never reuse a result from an earlier invocation.
        for (const suffix of ['.json', '.records.jsonl', '.policy.json']) rmSync(resolve(directory, `${seed}${suffix}`), { force: true });
        const { execution, result: acceptedResult } = await runBoundedResult(['--max-old-space-size=512', '--import', 'tsx', 'scripts/independent-profile-evaluation/seed-worker.ts', fixture.id, String(seed), directory], Math.min(manifest.budgets.hardCaseSeedMs, remaining), resultPath);
        if (acceptedResult) result = { ...acceptedResult, execution };
        else {
          const rowsPath = resolve(directory, `${seed}.records.jsonl`), completedQueries = existsSync(rowsPath) ? readFileSync(rowsPath, 'utf8').split('\n').filter(Boolean).length : 0;
          const resourceExit = execution.status === 'timeout' || execution.code === 2 || /heap out of memory|allocation failed/i.test(execution.stderr);
          const rejectedWorkerOutputPath = existsSync(resultPath) ? resolve(directory, `${seed}.rejected.json`) : undefined;
          if (rejectedWorkerOutputPath) copyFileSync(resultPath, rejectedWorkerOutputPath);
          result = { id: fixture.id, seed, status: resourceExit ? 'resource-exit' : 'incomplete', completeProfile: false, completeProfileGate: 'not-evaluated', reason: `Hard worker ${execution.status} (code ${execution.code}); no partial profile scored.`, completedQueries, execution,
            workerError: execution.code === 0 ? 'Successful worker produced no result.' : 'Worker did not exit successfully; its output cannot be scored.', rejectedWorkerOutputPath };
          writeFileSync(resultPath, JSON.stringify(result, null, 2) + '\n');
        }
      }
      results.push(result);
    }
    const rows = results.filter(result => result.id === fixture.id);
    console.log(JSON.stringify({ id: fixture.id, evaluated: rows.filter(result => result.status === 'evaluated').length, expected: seeds.length,
      fullProfileGateAllSeeds: rows.every(result => result.independent?.completeProfileGate === true), disposition: fixture.disposition }));
  }
  const summaries = manifest.fixtures.map((fixture: any) => {
    const rows = results.filter(result => result.id === fixture.id), gains = [0, 1].map(player => rows.flatMap(row => row.independent?.gains ? [row.independent.gains[player]] : []));
    const utilityRange = fixture.input.objective === 'chip-ev' ? 2 * fixture.input.stack : fixture.input.payouts[0] - fixture.input.payouts[1];
    return { id: fixture.id, objective: fixture.input.objective, street: fixture.input.street, expected: seeds.length, evaluated: gains[0].length, completeProfileGateAllSeeds: rows.every(row => row.independent?.completeProfileGate === true),
      players: gains.map((values, player) => { const mean = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
        const halfWidth = values.length === 20 ? utilityRange * Math.sqrt(Math.log(2 * manifest.fixtures.length * 2 / 0.05) / (2 * values.length)) : null;
        return { player, scale: fixture.scales?.[player], meanGain: mean, minGain: values.length ? Math.min(...values) : null, maxGain: values.length ? Math.max(...values) : null,
          interval95: mean !== null && halfWidth !== null ? [Math.max(0, mean - halfWidth), Math.min(utilityRange, mean + halfWidth)] : null,
          intervalMethod: `Simultaneous95%Hoeffding bounds for${manifest.fixtures.length * 2}case/player policy-seed means; exact per-seed values, every seed gated individually.` }; }) };
  });
  const report = { schema: 'independent.complete-profile-report.v2', mode, manifestHash: hashFile(manifestPath), candidateScopeHash: manifest.candidateScopeHash, evaluatedAt: new Date().toISOString(), runtime: process.version, cpu: cpus()[0]?.model,
    command: process.argv, seeds, denominator: { cases: manifest.fixtures.length, seedsPerCase: seeds.length, expected: manifest.fixtures.length * seeds.length }, results, summaries, controls: controlsResult,
    completeProfileMeasurements: results.filter(result => result.status === 'evaluated' && result.completeProfile).length,
    resourceExits: results.filter(result => result.status === 'resource-exit').length, correctnessFailures: results.filter(result => result.status === 'incomplete').length,
    strategyGradingSupported: false, ticket14Status: 'partial', scope: 'Restricted matched-full-chance profiles only; ordinary support remains unvalidated.', gaps: manifest.gaps,
    elapsedMs: performance.now() - started, peakParentRssKiB: process.resourceUsage().maxRSS };
  const path = resolve(output, mode === '--smoke' ? 'smoke.json' : 'full.json'); writeFileSync(path, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ report: path, measured: report.completeProfileMeasurements, resourceExits: report.resourceExits, expected: report.denominator.expected, controlsDetected: controlsResult.detected, elapsedMs: report.elapsedMs }));
  process.exitCode = !controlsResult.detected || report.correctnessFailures ? 1 : report.resourceExits || summaries.some((summary: any) => !summary.completeProfileGateAllSeeds) ? 2 : 0;
}

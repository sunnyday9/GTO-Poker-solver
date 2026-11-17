import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { cpus } from 'node:os';
import { heldOutPositions } from './fixtures';
import { compileEarlier } from './reference';
import { compareEarlier } from './compare';
import { negativeControls } from './controls';

const mode = process.argv[2];
if (!['--prepare', '--smoke', '--full'].includes(mode)) throw new Error('Use --prepare, --smoke or --full. Exit1=correctness/execution failure; exit2=conditional-only evidence or failed strategic criterion.');
const output = resolve('output/fresh-user-repairs/independent-earlier');
mkdirSync(output, { recursive: true });
const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const sourceFiles = ['contract.ts', 'fixtures.ts', 'reference.ts', 'profile.ts', 'contestant.ts', 'controls.ts', 'compare.ts', 'run.ts'];
const sourceHashes = Object.fromEntries(sourceFiles.map(file => [file, hashFile(`scripts/independent-earlier-evaluation/${file}`)]));
const reusedReferenceHashes = Object.fromEntries(['contract.ts', 'exact.ts', 'river-reference.ts'].map(file => [file, hashFile(`scripts/independent-evaluation/${file}`)]));
const policySources = Object.fromEntries(['src/practice/policy.ts', 'src/practice/policy-prior.ts', 'src/practice/belief.ts', 'src/solver/session-solver.ts', 'src/solver/outcome-cfr.ts',
  'src/solver/holdem.ts', 'src/solver/cards.ts', 'src/solver/icm.ts', 'src/solver/game.ts', 'src/domain/range.ts', 'src/solver/node-strategy.ts'].map(file => [file, hashFile(file)]));
const fixturePins = heldOutPositions.map(position => {
  const reference = compileEarlier(position);
  return { id: position.id, input: position, gameHash: reference.gameHash, referenceHash: reference.referenceHash, units: reference.units, baseline: reference.baseline,
    scales: reference.scales, startingPot: reference.startingPot, state: reference.state, cursor: reference.cursor, worlds: reference.worlds,
    complete: reference.complete, measurement: reference.measurement };
});
const manifestPath = resolve(output, 'manifest.json');
if (mode === '--prepare') {
  if (existsSync(manifestPath)) {
    const history = resolve(output, 'history', hashFile(manifestPath)); mkdirSync(history, { recursive: true });
    for (const file of ['manifest.json', 'smoke.json', 'full.json']) if (existsSync(resolve(output, file))) copyFileSync(resolve(output, file), resolve(history, file));
  }
  const seeds = new Set<number>(); while (seeds.size < 20) seeds.add(randomBytes(4).readUInt32LE());
  const manifest = { schema: 'independent.earlier-manifest.v1', preparedAt: new Date().toISOString(), sourceHashes, reusedReferenceHashes, policySources, fixturePins, seeds: [...seeds],
    preparationNotes: 'A preliminary smoke/full run is preserved in history. The final preparation adds a contestant-side legal replay check of the entire public prefix and reference input-dimension/safe-total guards. No candidate policy, fixture input, compute budget or criterion was tuned.',
    seedOrigin: '20 distinct cryptographic random uint32 seeds registered before evaluation; replay uses these immutable seeds.',
    reference: { origin: 'Separately authored independent finite public-prefix/range/runout enumeration, chip settlement, HU ICM and information-set best-response evaluator; reuses ticket13 independent 21-five-card-subset ranker.', version: 'independent-earlier-v1', license: 'CC0-1.0' },
    budget: { policy: 'Actual computePolicy(query) defaults:32 steps/1000ms; actual passes retained, with no changed policy settings.', smokeSeedsPerCase: 1, fullSeedsPerCase: 20,
      smokeTotalSeconds: 120, fullTotalSeconds: 3600, perCaseSeedSeconds: 60, referencePreparationSeconds: 120, heapLimitMiB: 512, maxWorldsPerCase: 4096 },
    correctnessToleranceUnits: 1e-9, conditionalGainFractionCriterion: 0.01,
    repeatedComparisonMethod: 'Every frozen seeded conditional response is evaluated exactly. Report all per-seed gains; gate each at1% of declared player scale. Across20 independent policy seeds, report mean/min/max and simultaneous95% Hoeffding intervals for16 case/player means. Action gaps have exact degenerate intervals under declared finite worlds, not full-deck confidence intervals.',
    jointDistribution: 'Positive hole-card range-weight product conditioned on no shared/public cards; runout weights renormalized separately for each hole-card pair after removing future-card blockers. Every weighted compatible world is pinned above.',
    scope: '8 heads-up earlier-street fixed-public-all-in-prefix response subgames,4 chipEV/4 ICM; preflop/flop/turn, varied stacks and facing amounts. Conditional measurements only; complete-profile gate unavailable.',
    gaps: ['All cases condition on an already committed public all-in opponent. No unconditioned full-hand profile, equilibrium or practice-hand validation.',
      'Independent reference chance support is finite and nonuniform as declared; actual practice training samples the full remaining deck. Results evaluate the frozen actual response in this restricted domain, not an exactly matched production full-chance game.',
      'Ordinary-support earlier-street strategy remains unvalidated; tiny ranges/runout supports do not satisfy that scope.',
      'Heads-up ICM with two payouts is affine in chip share; no multiway ICM curvature, outside-field ICM or bounty strategy is validated.',
      'No complete-profile, Nash or overall R3 gate can pass from these conditional-only results.'] };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'prepared-before-held-out-policy-evaluation', cases: fixturePins.length, seeds: seeds.size, manifest: manifestPath, manifestHash: hashFile(manifestPath) }));
} else {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  for (const [label, actual] of Object.entries({ sourceHashes, reusedReferenceHashes, policySources, fixturePins })) if (JSON.stringify(manifest[label]) !== JSON.stringify(actual)) throw new Error(`Pinned ${label} mismatch; prepare a separately declared run.`);
  const started = performance.now(), totalMs = mode === '--smoke' ? 120000 : 3600000;
  const seeds: number[] = mode === '--smoke' ? manifest.seeds.slice(0, 1) : manifest.seeds;
  const controls = negativeControls();
  const results: (ReturnType<typeof compareEarlier>)[] = [];
  for (const position of heldOutPositions) {
    for (const seed of seeds) {
      const remaining = totalMs - (performance.now() - started);
      const result = remaining <= 0 ? { id: position.id, seed, status: 'incomplete', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', error: 'Total budget exhausted.', elapsedMs: 0, independent: undefined }
        : compareEarlier(position, seed, Math.min(60000, remaining));
      results.push(result);
    }
    const rows = results.filter(result => result.id === position.id);
    console.log(JSON.stringify({ id: position.id, objective: position.objective, street: position.street, evaluated: rows.filter(result => result.status === 'evaluated').length,
      expected: seeds.length, conditionalCriterionPassedAllSeeds: rows.every(result => result.independent?.perPlayerGate?.every(gate => gate === true)), completeProfileGate: 'not-evaluated' }));
  }
  const summaries = heldOutPositions.map(position => {
    const rows = results.filter(result => result.id === position.id), reference = compileEarlier(position);
    const utilities = reference.worlds.flatMap(world => Object.values(world.actions).map(action => action.utility));
    return { id: position.id, objective: position.objective, street: position.street, expected: seeds.length, evaluated: rows.filter(row => row.status === 'evaluated').length,
      conditionalCriterionPassedAllSeeds: rows.every(row => row.independent?.perPlayerGate?.every(gate => gate === true)),
      players: [0, 1].map(player => {
        const gains = rows.flatMap(row => row.independent?.gains ? [row.independent.gains[player]] : []);
        const mean = gains.length ? gains.reduce((sum, value) => sum + value, 0) / gains.length : null;
        const range = Math.max(...utilities.map(utility => utility[player])) - Math.min(...utilities.map(utility => utility[player]));
        const halfWidth = gains.length === 20 ? range * Math.sqrt(Math.log(2 * 16 / 0.05) / (2 * gains.length)) : null;
        return { player, scale: reference.scales[player], meanGain: mean, minGain: gains.length ? Math.min(...gains) : null, maxGain: gains.length ? Math.max(...gains) : null,
          interval95: mean !== null && halfWidth !== null ? [Math.max(0, mean - halfWidth), Math.min(range, mean + halfWidth)] : null,
          halfWidth, intervalMethod: 'Hoeffding bounded gains; Bonferroni16case/player comparisons; unavailable with fewer than20seeds' };
      }) };
  });
  const report = { schema: 'independent.earlier-report.v1', mode, manifestHash: hashFile(manifestPath), preparedAt: manifest.preparedAt, evaluatedAt: new Date().toISOString(), command: process.argv,
    runtime: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model, peakRssKiB: process.resourceUsage().maxRSS, elapsedMs: performance.now() - started,
    seeds, policyBudget: manifest.budget.policy, denominator: { positions: 8, seedsPerPosition: seeds.length, expected: 8 * seeds.length }, controls, results, summaries,
    strategyGradingSupported: false, completeProfileEligible: 0, completeProfileGate: 'not-evaluated', scopeStatus: 'conditional-only;ordinary-support-and-full-chance-unvalidated', gaps: manifest.gaps,
    claim: 'Exact finite-support conditional response measurements of actual default-budget practice outputs. No full-profile or general poker accuracy claim.' };
  const path = resolve(output, mode === '--smoke' ? 'smoke.json' : 'full.json'); writeFileSync(path, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ report: path, expected: report.denominator.expected, evaluated: results.filter(result => result.status === 'evaluated').length,
    correctnessPassed: results.every(result => result.correctnessGate), negativeControlsDetected: controls.detected, completeProfileGate: report.completeProfileGate, elapsedMs: report.elapsedMs }));
  process.exitCode = !controls.detected || results.some(result => !result.correctnessGate) ? 1 : 2;
}

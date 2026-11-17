import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { heldOutPositions } from './fixtures';
import { compileRiver, digest } from './river-reference';
import { compareRiver, referenceProvenance } from './compare';
import { negativeControls } from './controls';

const mode = process.argv[2];
if (!['--prepare', '--smoke', '--full'].includes(mode)) throw new Error('Usage: node --max-old-space-size=512 --import tsx scripts/independent-evaluation/run.ts --prepare|--smoke|--full');
const output = resolve('output/fresh-user-repairs/independent-river');
mkdirSync(output, { recursive: true });
const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const sourceFiles = ['contract.ts', 'exact.ts', 'river-reference.ts', 'fixtures.ts', 'contestant.ts', 'compare.ts', 'controls.ts', 'run.ts'];
const sourceHashes = Object.fromEntries(sourceFiles.map(file => [file, hashFile(`scripts/independent-evaluation/${file}`)]));
const fixturePins = heldOutPositions.map(position => {
  const reference = compileRiver(position.input);
  return { id: position.id, method: position.method, input: position.input, notes: position.notes, analyticalValue: position.analyticalValue,
    fixtureHash: digest(position.input), referenceHash: reference.referenceHash, jointDistribution: 'normalized product of positive combo weights conditioned on no shared/board cards',
    worlds: reference.game.worlds.length, publicNodes: reference.publicNodes.length, objective: reference.game.objective, units: reference.game.units, baseline: reference.game.baseline,
    tree: 'independent compileRiver exhaustive finite tree; min raise, configured fractions, all-in; initial actor clockwise from button', complete: true };
});
const manifestPath = resolve(output, 'manifest.json');
const sourcePaths = ['src/solver/range-river.ts', 'src/solver/holdem.ts', 'src/solver/cards.ts', 'src/solver/river.ts', 'src/domain/range.ts', 'src/solver/node-strategy.ts', 'src/solver/cfr.ts'];
const policySources = Object.fromEntries(['baseline', 'candidate'].map(variant => [variant, Object.fromEntries(sourcePaths.map(path => [path, hashFile(variant === 'baseline' ? `output/fresh-user-repairs/baseline/${path}` : path)]))]));
if (mode === '--prepare') {
  if (existsSync(manifestPath)) {
    const history = resolve(output, 'history', hashFile(manifestPath));
    mkdirSync(history, { recursive: true });
    for (const file of ['manifest.json', 'smoke.json', 'full.json']) {
      if (existsSync(resolve(output, file))) copyFileSync(resolve(output, file), resolve(history, file));
    }
  }
  const manifest = { schema: 'independent.river-manifest.v1', preparedAt: new Date().toISOString(), reference: referenceProvenance, sourceHashes, policySources,
    fixturePins, development: 'Separate development-known-winner fixture is excluded from hold-out denominator.',
    preparationNotes: 'A preliminary smoke was preserved in history. Inspection found the blocker fixture had only one compatible deal, so reference preparation added a third hand before this pinned run. No solver policy, thresholds or compute settings were tuned.',
    metadataCorrections: [{ previousId: 'analytical-ip-nuts-asymmetric', id: 'analytical-oop-nuts-asymmetric', reason: 'Player 1 is the known winner and acts first with button 0, so the case is OOP. Identifier and description corrected only; game input, analytical values, policy, evaluator, thresholds and budgets unchanged.' }],
    toleranceChips: 1e-9, exploitabilityGateFractionOfInitialPot: 0.005,
    budgets: { referencePreparationSeconds: 120, smokeTotalSeconds: 120, fullTotalSeconds: 3600, perCaseSeconds: 60, heapLimitMiB: 512, independentTreeNodes: 300000, smokeIterations: 200, fullIterations: 10000 },
    budgetScope: 'The 10,000-update budget is explicitly chosen for this standalone exact river evaluation. It is not the shipped quick-river 3,000-update profile or practice 32-update policy budget. Baseline/candidate here identify frozen river engines, not default practice policies.',
    seeds: [], seedRationale: 'Deterministic exact CFR and exhaustive evaluation; no sampled comparisons or confidence intervals.',
    scope: 'Heads-up river chip EV only; four analytical singleton games and four exhaustively enumerated restricted supports.',
    gaps: ['Ordinary broad-range river strategy unvalidated: the class-support case is still only 22 combos per player.', 'No external reference with exactly matched game imported; separate local implementation used.', 'Earlier streets, multiway, ICM/bounty and unrestricted betting not evaluated.', 'Reference is a complete independently enumerated game/evaluator, not an external equilibrium policy.'] };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ status: 'prepared-before-candidate-evaluation', positions: fixturePins.length, manifest: manifestPath, manifestHash: hashFile(manifestPath) }));
} else {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (JSON.stringify(manifest.sourceHashes) !== JSON.stringify(sourceHashes) || JSON.stringify(manifest.fixturePins) !== JSON.stringify(fixturePins)
    || JSON.stringify(manifest.policySources) !== JSON.stringify(policySources)) throw new Error('Pinned fixture/reference/policy source mismatch; prepare a new declared run before evaluating.');
  const started = performance.now(), totalMs = mode === '--smoke' ? 120_000 : 3_600_000;
  const controls = negativeControls();
  const results: (ReturnType<typeof compareRiver> & { variant: 'baseline' | 'candidate' })[] = [];
  for (const variant of ['baseline', 'candidate'] as const) for (const position of heldOutPositions) {
    const result = performance.now() - started >= totalMs ? { id: position.id, method: position.method, status: 'incomplete', error: 'Total run budget exhausted.', qualityGate: false,
      correctnessGate: false, elapsedMs: 0, independent: undefined, referenceValue: undefined, policyCompleteness: 'unavailable' }
      : compareRiver(position, { iterations: mode === '--smoke' ? 200 : 10000, perCaseMs: Math.min(60_000, totalMs - (performance.now() - started)) }, variant);
    results.push({ variant, ...result });
    console.log(JSON.stringify({ variant, id: result.id, status: result.status, qualityGate: result.qualityGate,
      exploitability: 'independent' in result ? result.independent?.exploitability : undefined,
      error: 'error' in result ? result.error : undefined }));
  }
  const report = { schema: 'independent.river-report.v1', mode, manifestHash: hashFile(manifestPath), preparedAt: manifest.preparedAt, evaluatedAt: new Date().toISOString(),
    configuration: process.argv, runtime: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model, logicalCpus: cpus().length,
    physicalMemoryBytes: totalmem(), peakRssKiB: process.resourceUsage().maxRSS, elapsedMs: performance.now() - started,
    sourceHashes, policySources, budgetScope: manifest.budgetScope, controls, denominator: { perVariant: 8, variants: 2, total: 16 }, results,
    strategyGradingSupported: false, scopeStatus: 'ordinary-support-unvalidated',
    summary: ['baseline', 'candidate'].map(variant => ({ variant, evaluated: results.filter(result => result.variant === variant && result.status === 'evaluated').length,
      passed: results.filter(result => result.variant === variant && result.qualityGate).length, required: 8 })), gaps: manifest.gaps,
    claim: mode === '--smoke' ? 'Execution smoke only. Full-budget restricted-game gates require --full.' : 'Per-case finite-tree gates only. No full-game poker, ordinary-support, practice-opponent or MTT accuracy claim.' };
  const reportPath = resolve(output, mode === '--smoke' ? 'smoke.json' : 'full.json');
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ report: reportPath, summary: report.summary, negativeControlsDetected: controls.detected, elapsedMs: report.elapsedMs }));
  if (!controls.detected || report.summary.some(variant => variant.evaluated !== 8 || variant.passed !== 8)) process.exitCode = 1;
}

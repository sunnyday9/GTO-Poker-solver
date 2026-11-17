import { randomBytes, createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { positions } from './fixtures';
import { compileMultiway, prefixState, profileMeasurement, subsetPrizeEquity, type Position } from './reference';
import { compareMultiway } from './compare';
import { ordinarySupportSanity } from './sanity';
import { digest } from '../independent-evaluation/river-reference';

const args = process.argv.slice(2), mode = args.find(x => /^--(prepare|development|smoke|full)$/.test(x)), get = (name: string) => args.find(x => x.startsWith(`--${name}=`))?.slice(name.length + 3);
const players = Number(get('players')) as 6 | 9;
if (![6, 9].includes(players)) throw new Error('Supply --players=6|9.');
const list = positions(players, args.includes('--development-fixture'));
const requested = list.find(p => p.id === get('case'));
function fallback(p: Position, error: string) {
  const state = prefixState(p), startingPot = state.committed.reduce((a, b) => a + b, 0), units = p.objective === 'chip-ev' ? 'chips' : 'prize-units';
  return { id: p.id, input: p, fixtureHash: digest(p), referenceHash: null, players, street: p.street, objective: p.objective, stackRegime: p.stackRegime,
    complete: false, measurement: profileMeasurement(state), units,
    baseline: p.objective === 'chip-ev' ? 'final-stack-minus-original-hand-starting-stack' : 'final-one-hand-prize-equity-minus-initial-prize-equity',
    scales: p.objective === 'chip-ev' ? p.stacks.map(() => startingPot) : subsetPrizeEquity(p.stacks, p.payouts), startingPot, error };
}
/** Hash the exact bytes subsequently parsed; neither missing nor changed preflight
 * evidence may silently change a prepared execute-versus-skip disposition. */
function verifiedPreflight(manifest?: any) {
  if (players !== 9) return null;
  const path = resolve('output/fresh-user-repairs/independent-multiway/nine/manifest.json');
  if (!manifest && !existsSync(path)) throw new Error('Immutable resource preflight manifest is missing.');
  const pinned = (manifest ?? JSON.parse(readFileSync(path, 'utf8'))).resourcePreflight;
  if (!pinned?.file || !pinned.hash || !existsSync(resolve(pinned.file))) throw new Error('Immutable resource preflight is missing.');
  const bytes = readFileSync(resolve(pinned.file));
  if (createHash('sha256').update(bytes).digest('hex') !== pinned.hash) throw new Error('Immutable resource preflight hash changed.');
  return JSON.parse(bytes.toString('utf8'));
}
if (args.includes('--sanity-worker')) { console.log(JSON.stringify(ordinarySupportSanity(players))); }
else if (args.includes('--worker') || args.includes('--reference-worker')) {
  if (!requested) throw new Error('Unknown case.');
  const workerStarted = performance.now(), preflight = args.includes('--worker') ? verifiedPreflight() : null;
  try {
    if (args.includes('--worker') && requested.id.includes('-river-complete-') && preflight?.error?.includes('ETIMEDOUT')) {
      console.log(JSON.stringify({ ...fallback(requested, 'Complete nine-seat policy profile skipped after same-size development profile exceeded hard60second case/seed wall budget.'), input: undefined, seed: Number(get('seed')), status: 'resource-incomplete', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', records: [], independent: null,
        resourceExit: { stage: 'development-preflight', directlyMeasuredObjective: 'chip-ev', otherObjective: 'ICM skipped as an equal-size additional-cost profile; no timing or utility invented', elapsedMs: preflight.elapsedMs, predictedProfileInformationSets: 2304, error: preflight.error }, elapsedMs: performance.now() - workerStarted, peakRssKiB: process.resourceUsage().maxRSS }));
    }
    else if (args.includes('--reference-worker')) { const r = compileMultiway(requested); console.log(JSON.stringify({ ...fallback(requested, ''), complete: r.complete, referenceHash: r.referenceHash, measurement: r.measurement, error: undefined, referenceNodes: Object.keys(r.observations).length, terminals: r.terminals.length })); }
    else console.log(JSON.stringify({ ...compareMultiway(requested, Number(get('seed'))), elapsedMs: performance.now() - workerStarted, peakRssKiB: process.resourceUsage().maxRSS }));
  } catch (error) { console.log(JSON.stringify({ ...fallback(requested, String(error)), seed: Number(get('seed')), status: String(error).includes('reference-node-limit') ? 'reference-unavailable' : 'error', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', records: [], independent: null })); }
} else {
  if (!mode) throw new Error('Supply --prepare|--development|--smoke|--full. Exit2 means evidence remains unvalidated.');
  const output = resolve(`output/fresh-user-repairs/independent-multiway/${players === 6 ? 'six' : 'nine'}`); mkdirSync(output, { recursive: true });
  const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
  const sourceHashes = Object.fromEntries(readdirSync('scripts/independent-multiway-evaluation').filter(x => x.endsWith('.ts')).sort().map(x => [`scripts/independent-multiway-evaluation/${x}`, hash(`scripts/independent-multiway-evaluation/${x}`)]));
  const reusedReferenceHashes = Object.fromEntries(['scripts/independent-earlier-evaluation/contract.ts', 'scripts/independent-earlier-evaluation/profile.ts', 'scripts/independent-evaluation/river-reference.ts'].map(x => [x, hash(x)]));
  const policySources = Object.fromEntries(['src/practice/policy.ts', 'src/practice/policy-prior.ts', 'src/practice/belief.ts', 'src/solver/session-solver.ts', 'src/solver/outcome-cfr.ts', 'src/solver/holdem.ts', 'src/solver/cards.ts', 'src/solver/icm.ts', 'src/solver/game.ts', 'src/domain/range.ts', 'src/solver/node-strategy.ts'].map(x => [x, hash(x)]));
  const budgets = { referencePreparationSeconds: 120, smokeTotalSeconds: 120, fullTotalSeconds: 3600, perCaseSeedSeconds: 60, heapLimitMiB: 512 };
  const child = (p: Position, seed: number, timeout: number, reference = false, development = false) => {
    const result = spawnSync(process.execPath, ['--max-old-space-size=512', '--import', 'tsx', 'scripts/independent-multiway-evaluation/run.ts', reference ? '--reference-worker' : '--worker', `--players=${players}`, `--case=${p.id}`, `--seed=${seed}`, ...(development ? ['--development-fixture'] : [])], { encoding: 'utf8', timeout: Math.max(1, Math.floor(timeout)), maxBuffer: 32 * 1024 * 1024, windowsHide: true });
    try { if (result.error || result.status !== 0) throw result.error ?? new Error(result.stderr); return JSON.parse(result.stdout.trim()); }
    catch { return { ...fallback(p, result.error?.message ?? result.stderr.slice(-2000)), seed, status: 'resource-incomplete', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', records: [], independent: null, resourceExit: { status: result.status, signal: result.signal, error: result.error?.message } }; }
  };
  const manifestPath = resolve(output, 'manifest.json');
  if (mode === '--prepare') {
    if (existsSync(manifestPath)) throw new Error('Immutable manifest exists; archive explicitly before preparing new pins.');
    const started = performance.now(), seedSource = get('seeds-from'), preserved: number[] | null = seedSource ? JSON.parse(readFileSync(resolve(seedSource), 'utf8')).seeds : null;
    if (preserved && (preserved.length !== 20 || new Set(preserved).size !== 20 || preserved.some(seed => !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff))) throw new Error('Expected20distinct uint32 preserved seeds.');
    const seeds = new Set<number>(preserved ?? []); while (seeds.size < 20) seeds.add(randomBytes(4).readUInt32LE());
    const fixturePins = list.map(p => performance.now() - started >= 120000 ? fallback(p, 'Reference preparation total budget exhausted.') : child(p, 0, Math.min(15000, 120000 - (performance.now() - started)), true));
    const gaps = ['Ordinary-support independent strategic reference unavailable; deal/actor-view/settlement sanity is correctness only.', 'Finite authored joint support and runouts do not match full-deck production training chance support.', 'Fixed public all-in prefix profiles support conditional deviations only, never whole-game equilibrium or a Nash certificate.', 'Unopened complete counterfactual trees exceeding12000nodes retain explicit missing-reference rows; no continuation is invented.'];
    const manifest = { schema: 'independent.multiway-manifest.v1', players, seedPinOrigin: seedSource ? { preservedFrom: seedSource, hash: hash(resolve(seedSource)) } : 'fresh-cryptographic-seeds', preparedAt: new Date().toISOString(), fixturePins, seeds: [...seeds], budgets, sourceHashes, reusedReferenceHashes, policySources,
      candidateScopeHash: hash('docs/validation/practice-candidate-scope-2026-11-12.json'),
      resourcePreflight: players === 9 ? { file: 'output/fresh-user-repairs/independent-multiway/nine/complete-development-timing.json', hash: hash('output/fresh-user-repairs/independent-multiway/nine/complete-development-timing.json'), reason: '2304-info-set complete-profile development chipEV exceeded60seconds. Preserve all40complete heldout rows as predicted resource-incomplete; ICM extra profile is equal-size plus additional valuation work, not directly timed.' } : null,
      referenceProvenance: { origin: 'Separately authored multiway transitions, contribution-tier settlement, subset-ICM and exact information-set best response. Shared independent21subset ranker.', version: 'independent-multiway-v2', license: 'CC0-1.0', policyBudget: 'Actual computePolicy(query) defaults32steps/1000ms; no tuning.', numericTolerance: 1e-9, nodeLimit: 12000, seeds: '20distinct crypto.randomBytes uint32 registered before evaluation', jointDistribution: 'Uniform authored joint hole worlds, compatible runouts weighted then global renormalization.', fixedOpponentModel: 'Allin prefix declared publicly; every remaining counterfactual information set uses actual shipped conditional policy. Production public training uses marginal ranges of authored joint support.', statisticalProcedure: 'Report each seeded exact finite-policy gain. Across20seeds, simultaneous95% Hoeffding intervals for all declared positions×players with declared gain bound:2totalChips chipEV or2prizePool ICM. Every seed retained. Pairwise action gaps use exact zero-width intervals only within the declared frozen finite model; crossing or touching0 is unresolved. Half-width gate: max(0.01BB,0.005startingPot) chips,0.005initialPrizeEquity ICM. This is not production full-chance uncertainty.' }, gaps };
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2)); console.log(JSON.stringify({ status: 'prepared', players, positions: fixturePins.length, referenceComplete: fixturePins.filter(x => x.complete).length, elapsedMs: performance.now() - started }));
  } else {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    verifiedPreflight(manifest);
    for (const [name, value] of Object.entries({ sourceHashes, reusedReferenceHashes, policySources })) if (digest(value) !== digest(manifest[name])) throw new Error(`Immutable ${name} changed.`);
    if (mode !== '--development' && !existsSync(resolve(output, 'development.json'))) throw new Error('Run --development before held-out evaluation.');
    const started = performance.now(), development = mode === '--development', matrix = development ? positions(players, true) : list;
    const seeds: number[] = mode === '--full' ? manifest.seeds : [development ? 20261112 : manifest.seeds[0]], totalMs = mode === '--full' ? 3600000 : 120000;
    const results: any[] = [];
    for (const p of matrix) {
      const pin = manifest.fixturePins.find((x: any) => x.id === p.id);
      for (const seed of seeds) {
        const remaining = totalMs - (performance.now() - started);
        const result = remaining <= 0 ? { ...fallback(p, 'Total wall budget exhausted.'), seed, status: 'resource-incomplete', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', independent: null, records: [], resourceExit: { budget: 'total' } }
          : !development && !pin?.complete ? { ...pin, input: undefined, seed, status: 'reference-unavailable', correctnessGate: false, completeProfileGate: 'not-evaluated', qualityStatus: 'unvalidated', independent: null, records: [] }
          : child(p, seed, Math.min(60000, remaining), false, development);
        if (!development && result.referenceHash && result.referenceHash !== pin.referenceHash) { result.status = 'error'; result.correctnessGate = false; result.error = 'Pinned reference hash mismatch.'; }
        results.push(result);
      }
      console.log(JSON.stringify({ id: p.id, evaluated: results.filter(x => x.id === p.id && x.status === 'evaluated').length, expected: seeds.length, elapsedMs: performance.now() - started }));
    }
    const summaries = matrix.map(p => { const rows = results.filter(x => x.id === p.id), supported = rows.filter(x => x.status === 'evaluated'); const bound = 2 * (p.objective === 'chip-ev' ? p.stacks.reduce((a, b) => a + b, 0) : p.payouts.reduce((a, b) => a + b, 0));
      return { id: p.id, street: p.street, objective: p.objective, players, evaluated: supported.length, expected: seeds.length, perPlayer: Array.from({ length: players }, (_, i) => { const gains = supported.map(x => x.independent.gains[i]), mean = gains.length ? gains.reduce((a, b) => a + b, 0) / gains.length : null, halfWidth = gains.length >= 20 ? bound * Math.sqrt(Math.log(2 * matrix.length * players / 0.05) / (2 * gains.length)) : null; return { player: i, meanGain: mean, min: gains.length ? Math.min(...gains) : null, max: gains.length ? Math.max(...gains) : null, simultaneous95Hoeffding: halfWidth === null ? null : [Math.max(0, mean! - halfWidth), Math.min(bound, mean! + halfWidth)], sufficientSeeds: gains.length >= 20 }; }) }; });
    const sanityChild = spawnSync(process.execPath, ['--max-old-space-size=512', '--import', 'tsx', 'scripts/independent-multiway-evaluation/run.ts', '--sanity-worker', `--players=${players}`], { encoding: 'utf8', timeout: Math.max(1, Math.min(60000, totalMs - (performance.now() - started))), maxBuffer: 4 * 1024 * 1024, windowsHide: true });
    let sanity: any;
    try { if (sanityChild.error || sanityChild.status !== 0) throw sanityChild.error; sanity = JSON.parse(sanityChild.stdout); }
    catch { sanity = { purpose: 'correctness-only', correctnessGate: false, ordinaryStrategicReference: 'unavailable', resourceExit: { status: sanityChild.status, signal: sanityChild.signal, error: sanityChild.error?.message } }; }
    const report = { schema: 'independent.multiway-report.v1', players, mode, createdAt: new Date().toISOString(), manifestHash: hash(manifestPath), developmentOnly: development, sourceHashes, policySources, developmentArtifactHash: development ? null : hash(resolve(output, 'development.json')), results,
      denominator: { positions: matrix.length, minimumMatrixPositions: 16, seedsPerPosition: seeds.length, expected: matrix.length * seeds.length }, summaries,
      hardware: { cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem() }, runtime: { node: process.version, platform: process.platform, elapsedMs: performance.now() - started, command: process.argv }, budgets,
      ordinarySupportSanity: sanity, strategyGradingSupported: false, gaps: manifest.gaps };
    writeFileSync(resolve(output, `${mode.slice(2)}.json`), JSON.stringify(report, null, 2));
    process.exitCode = results.some(x => x.status === 'error') || !report.ordinarySupportSanity.correctnessGate ? 1 : 2;
  }
}





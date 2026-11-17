import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type Json = Record<string, any>;
export interface ChildSpec { key: string; path: string; kind: 'river' | 'earlier' | 'multiway'; players: number }
export const defaultChildren: ChildSpec[] = [
  { key: 'river', path: 'output/fresh-user-repairs/independent-river/manifest.json', kind: 'river', players: 2 },
  { key: 'earlier', path: 'output/fresh-user-repairs/independent-profile/manifest.json', kind: 'earlier', players: 2 },
  { key: 'six', path: 'output/fresh-user-repairs/independent-multiway/six/manifest.json', kind: 'multiway', players: 6 },
  { key: 'nine', path: 'output/fresh-user-repairs/independent-multiway/nine/manifest.json', kind: 'multiway', players: 9 },
];
export const hashFile = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
export const readJson = (path: string): Json => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
export interface Position { key: string; child: string; id: string; players: number; kind: ChildSpec['kind']; referenceComplete: boolean; pin: Json; seeds: number[] }
export interface SuiteManifest {
  schema: string; frozenAt: string; positions: Position[];
  children: (ChildSpec & { hash: string; schema: string; budgets: Json; sourceHashes: Record<string, string>; evidenceHashes: Record<string, string> })[];
  budgets: { smokeTotalMs: number; fullTotalMs: number; hardCaseSeedMs: number; heapLimitMiBPerChild: number; referencePreparationTotalMs: number; maxChildStdoutBytes: number };
  procedure: Json;
}
function sourceHashes(spec: ChildSpec, manifest: Json): Record<string, string> {
  const hashes: Record<string, string> = { ...(manifest.allSourceHashes ?? {}) };
  for (const [path, hash] of Object.entries(manifest.sourceHashes ?? {})) {
    const prefix = spec.kind === 'river' ? 'scripts/independent-evaluation/' : spec.kind === 'earlier' ? 'scripts/independent-profile-evaluation/' : 'scripts/independent-multiway-evaluation/';
    hashes[path.includes('/') ? path : prefix + path] = String(hash);
  }
  for (const [path, hash] of Object.entries(manifest.reusedReferenceHashes ?? {})) hashes[path] = String(hash);
  for (const [path, hash] of Object.entries(manifest.policySources?.candidate ?? manifest.policySources ?? {})) if (typeof hash === 'string') hashes[path] = hash;
  for (const [path, hash] of Object.entries(manifest.policySources?.baseline ?? {})) if (typeof hash === 'string') hashes[`output/fresh-user-repairs/baseline/${path}`] = hash;
  return hashes;
}
export function buildManifest(root: string, specs: readonly ChildSpec[] = defaultChildren): SuiteManifest {
  const positions: Position[] = [];
  const children = specs.map(spec => {
    const path = resolve(root, spec.path), manifest = readJson(path), pins: Json[] = manifest.fixturePins ?? manifest.fixtures;
    const expected = spec.kind === 'multiway' ? 16 : 8;
    if (!Array.isArray(pins) || pins.length < expected) throw new Error(`${spec.key}: require at least${expected} canonical positions.`);
    const seeds = manifest.seeds ?? [];
    if (spec.kind !== 'river' && (new Set(seeds).size < 20 || seeds.some((seed: unknown) => !Number.isSafeInteger(seed)))) throw new Error(`${spec.key}: require20 distinct integer policy seeds.`);
    if (spec.kind === 'multiway') {
      const cells = pins.map(pin => `${pin.input?.street}/${pin.input?.objective}/${pin.input?.stackRegime}`);
      const required = ['preflop', 'flop', 'turn', 'river'].flatMap(street => ['chip-ev', 'icm'].flatMap(objective => ['short', 'deep'].map(regime => `${street}/${objective}/${regime}`)));
      if (required.some(cell => !cells.includes(cell))) throw new Error(`${spec.key}: incomplete required street/objective/stack matrix.`);
    }
    if (spec.kind === 'earlier' && (!['preflop', 'flop', 'turn'].every(street => pins.some(pin => pin.input?.street === street))
      || ['chip-ev', 'icm'].some(objective => pins.filter(pin => pin.input?.objective === objective).length < 4))) throw new Error('Earlier-street matrix requires preflop/flop/turn and at least four cases per objective.');
    for (const pin of pins) {
      if (!pin.id || !pin.input || (!pin.referenceHash && (pin.referenceComplete ?? pin.complete) === true)) throw new Error(`${spec.key}: incomplete identity/input/reference pin.`);
      const key = `${spec.key}/${pin.id}`;
      if (positions.some(position => position.key === key)) throw new Error(`Duplicate position: ${key}`);
      positions.push({ key, child: spec.key, id: pin.id, kind: spec.kind, players: spec.players, seeds: spec.kind === 'river' ? [] : seeds,
        referenceComplete: (pin.referenceComplete ?? pin.complete) === true, pin });
    }
    const evidenceHashes: Record<string, string> = {};
    if (manifest.resourcePreflight?.file && manifest.resourcePreflight?.hash) evidenceHashes[manifest.resourcePreflight.file] = manifest.resourcePreflight.hash;
    for (const observation of manifest.timingObservations ?? []) if (observation.path && observation.sha256) evidenceHashes[observation.path] = observation.sha256;
    return { ...spec, hash: hashFile(path), schema: manifest.schema, budgets: manifest.budgets ?? {}, sourceHashes: sourceHashes(spec, manifest), evidenceHashes };
  });
  if (positions.length < 48 || children.filter(child => child.kind === 'river').length !== 1 || children.filter(child => child.kind === 'earlier').length !== 1
    || !children.some(child => child.players === 6) || !children.some(child => child.players === 9)) throw new Error('Require at least8river+8earlier+16six+16nine; retain additional held-out cases. Development and v1stress are excluded.');
  return { schema: 'riverlab.independent-suite-manifest.v1', frozenAt: new Date().toISOString(), positions, children,
    budgets: { smokeTotalMs: 120000, fullTotalMs: 3600000, hardCaseSeedMs: 60000, heapLimitMiBPerChild: 512, referencePreparationTotalMs: 120000, maxChildStdoutBytes: 32 * 1024 * 1024 },
    procedure: { sampledSeeds: 'All child-pinned seeds (at least20) per sampled held-out position; one seed in execution smoke.',
      pairedWorlds: 'Exact matched finite worlds for all alternatives within each complete frozen profile. No cross-game value averaging.',
      intervals: 'Retain child per-seed exact action-gap intervals and per-case simultaneous policy-seed intervals. Missing or conditional references cannot pass complete-profile gates.',
      multiplicity: 'For newly executed sampled results, per-case/player mean gain uses simultaneous95%Hoeffding intervals over all required sampled case/player comparisons, exact finite-world evaluation within each seed. Individual seed gates remain mandatory.',
      development: 'Pre-existing development artifacts and baseline source identity must be verified separately before held-out invocation. Historical child runs remain historical.',
      river: 'Standalone exact river solver: smoke200/full10000updates. This is neither quick-river3000 nor practice32; deterministic river has no sampled seed interval.',
      claim: 'Ordinary-support references are absent; strategy grading unsupported even when restricted gates pass.' } };
}
export function verifyManifest(root: string, manifest: SuiteManifest): string[] {
  const errors: string[] = [];
  for (const child of manifest.children) {
    const path = resolve(root, child.path);
    if (!existsSync(path) || hashFile(path) !== child.hash) errors.push(`Child manifest changed: ${child.path}`);
    for (const [path, hash] of Object.entries(child.sourceHashes)) if (!existsSync(resolve(root, path)) || hashFile(resolve(root, path)) !== hash) errors.push(`Source changed: ${path}`);
    for (const [path, hash] of Object.entries(child.evidenceHashes)) if (!existsSync(resolve(root, path)) || hashFile(resolve(root, path)) !== hash) errors.push(`Child evidence changed: ${path}`);
  }
  return [...new Set(errors)];
}
export function expectedSlots(manifest: SuiteManifest, mode: 'smoke' | 'full') {
  return manifest.positions.flatMap(position => (position.kind === 'river' ? [null] : mode === 'smoke' ? position.seeds.slice(0, 1) : position.seeds)
    .map(seed => ({ key: `${position.key}/${seed ?? 'deterministic'}`, position, seed })));
}
export function summarize(manifest: SuiteManifest, mode: 'smoke' | 'full', results: Json[]) {
  const slots = expectedSlots(manifest, mode);
  const rows = slots.map(slot => {
    const observed = results.filter(result => result.slot === slot.key);
    if (observed.length !== 1) return { slot: slot.key, position: slot.position.key, status: observed.length ? 'duplicate-result' : 'missing', gate: false };
    const result = observed[0];
    const gate = slot.position.referenceComplete && result.status === 'evaluated' && (slot.position.kind === 'river' ? result.qualityGate === true && result.correctnessGate !== false
      : (result.completeProfile === true || result.measurement === 'complete-finite-profile') && (result.independent?.completeProfileGate ?? result.completeProfileGate) === true && result.correctnessGate !== false);
    return { ...result, gate, position: slot.position.key };
  });
  const strata = manifest.children.map(child => {
    const group = rows.filter(row => row.position.startsWith(child.key + '/'));
    return { stratum: child.key, positions: manifest.positions.filter(position => position.child === child.key).length, expected: group.length,
      measured: group.filter(row => row.status === 'evaluated').length, restrictedPassed: group.filter(row => row.gate).length,
      missing: group.filter(row => row.status === 'missing').length, resourceExits: group.filter(row => row.status === 'resource-exit').length,
      referenceUnavailable: group.filter(row => row.status === 'reference-unavailable').length,
      failures: group.filter(row => !['missing', 'resource-exit', 'reference-unavailable', 'evaluated'].includes(String(row.status))).length };
  });
  return { status: 'partial', strategyGradingSupported: false, expected: slots.length, rows, strata,
    claim: 'Restricted measurements only. Missing references, insufficient samples, failed gates and ordinary-support gaps remain unvalidated.' };
}

export function caseIntervals(manifest: SuiteManifest, results: Json[]) {
  const comparisons = manifest.positions.filter(position => position.kind !== 'river').reduce((sum, position) => sum + position.players, 0);
  return manifest.positions.filter(position => position.kind !== 'river').map(position => {
    const rows = results.filter(row => row.slot?.startsWith(position.key + '/') && row.status === 'evaluated');
    const input = position.pin.input, stacks: number[] = input.stacks ?? (input.stack ? [input.stack, input.stack] : []);
    const utilityRange = input.objective === 'chip-ev' ? 2 * stacks.reduce((sum, stack) => sum + stack, 0)
      : Array.isArray(input.payouts) ? Math.max(...input.payouts) - Math.min(...input.payouts) : 0;
    return { position: position.key, expectedSeeds: position.seeds.length, referenceComplete: position.referenceComplete,
      measurement: position.pin.measurement ?? 'complete-finite-profile',
      players: Array.from({ length: position.players }, (_, player) => {
        const values = rows.flatMap(row => Number.isFinite(row.independent?.gains?.[player]) ? [Number(row.independent.gains[player])] : []);
        const seeds = new Set(rows.filter(row => Number.isFinite(row.independent?.gains?.[player])).map(row => row.seed));
        const meanGain = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
        const complete = values.length === position.seeds.length && seeds.size === position.seeds.length && position.seeds.every(seed => seeds.has(seed));
        const halfWidth = complete && utilityRange > 0 ? utilityRange * Math.sqrt(Math.log(2 * comparisons / 0.05) / (2 * values.length)) : null;
        return { player, samples: values.length, scale: position.pin.scales?.[player] ?? null, meanGain,
          minGain: values.length ? Math.min(...values) : null, maxGain: values.length ? Math.max(...values) : null,
          interval95: meanGain !== null && halfWidth !== null ? [Math.max(0, meanGain - halfWidth), Math.min(utilityRange, meanGain + halfWidth)] : null,
          intervalMethod: 'Simultaneous95%Hoeffding over all required sampled position/player mean gains; no interval before every pinned seed is measured. Exact finite-world alternatives paired within seed. Conditional-subgame intervals retain conditional scope.',
          simultaneousComparisons: comparisons, utilityRange: utilityRange || null };
      }) };
  });
}

/** Derived evidence keeps aggregate provenance; it never impersonates a standalone child run. */
export function childEvidenceExtracts(manifest: SuiteManifest, report: Json, reportHash: string, reportPath: string) {
  return manifest.children.map(child => ({
    schema: 'riverlab.aggregate-child-evidence.v1', evidenceOrigin: 'fresh-aggregate-run', status: 'partial', strategyGradingSupported: false,
    parentReport: { path: reportPath, sha256: reportHash, manifestHash: report.manifestHash, mode: report.mode, evaluatedAt: report.evaluatedAt },
    child: { key: child.key, path: child.path, hash: child.hash, schema: child.schema },
    denominator: report.strata.find((stratum: Json) => stratum.stratum === child.key),
    rows: report.rows.filter((row: Json) => row.position.startsWith(child.key + '/')),
    caseIntervals: (report.caseIntervals ?? []).filter((row: Json) => row.position.startsWith(child.key + '/')),
    provenance: 'Per-case rows from the cited aggregate invocation. Includes missing/reference/resource/error rows. Does not overwrite or relabel historical standalone reports.' }));
}

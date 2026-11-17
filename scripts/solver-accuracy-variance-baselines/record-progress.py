"""Seal this research stage after measurements, independent analysis and replay."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime, hashlib, json, shutil

read = lambda p: json.loads(p.read_text(encoding='utf8'))
def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        while chunk := f.read(1024 * 1024): h.update(chunk)
    return h.hexdigest()

root = Path('output/solver-accuracy-variance-baselines')
target = root / 'progress-receipt-v1.json'; audit_path = root / 'preservation-audit-v1.json'; snapshot = root / 'final-source-v1'
assert not any(p.exists() for p in [target, audit_path, snapshot])
parent = Path('output/solver-accuracy-public-context/progress-receipt-v1.json')
assert sha(parent) == 'e1f8b5786194337b453bfd46899c4138154987bd1579d29dbd5f3759b94686db'
previous = read(parent); parents = [parent] + [Path(p) for p in previous['preservationAudit']['priorReceiptHashes']]
for name, h in previous['preservationAudit']['priorReceiptHashes'].items(): assert sha(Path(name)) == h
historical = {}
for rp in parents:
    for name, v in read(rp)['artifacts'].items():
        h = v['sha256'] if isinstance(v, dict) else v
        assert name not in historical or historical[name] == h
        historical[name] = h
assert len(historical) == 20174
resolutions = previous['preservationAudit']['historicalPathResolutions']
assert set(resolutions) == {'CONTEXT.md'}
for name, v in resolutions.items():
    assert historical[name] == v['historicalSha256']
    assert sha(Path(v['preservedAt'])) == v['historicalSha256'] and sha(Path(name)) == v['liveSha256']
def check(item):
    name, h = item
    p = Path(resolutions[name]['preservedAt']) if name in resolutions else Path(name)
    assert sha(p) == h, 'Historical drift ' + name
with ThreadPoolExecutor(max_workers=4) as pool:
    for i, _ in enumerate(pool.map(check, historical.items()), 1):
        if i % 3000 == 0: print(json.dumps({'historicalVersionsVerified': i, 'total': len(historical)}), flush=True)
assert len(previous['sourceHashes']) == 527
for name, h in previous['sourceHashes'].items(): assert sha(Path(name)) == h, 'Parent source drift ' + name

protocols = {}
for folder, count, expected in [
    ('probe-v1', 535, '03d69aa2a5d3fce6de3c093708d6bac37ffe19ce9923e06e2393ca9d4e4c4bbe'),
    ('probe-target-v1', 539, '357c99141b4900948842b7c115707328ad21d4b80d2238fb43b9c607558f61d1'),
    ('probe-fold-v1', 543, '27f8f9d2519e08de8ff32af1e2fc912ccf2ee969b9e15750c6d6e6b15822f2f4'),
    ('probe-regrets-v1', 545, '9a2049af70d64e6799db4cf5a1efd8eb3b9752d9f212614a691da45c4f84914f'),
    ('quality-v1', 557, '42fe8c49493676884dc6d71e9b189946c5e2150059bb385d35e60b2efd01b0df'),
]:
    protocol = root / folder; m = read(protocol / 'manifest.json')
    assert sha(protocol / 'manifest.json') == expected and len(m['sourceHashes']) == count
    for name, h in m['sourceHashes'].items(): assert sha(protocol / 'source' / name) == h and sha(Path(name)) == h, 'Frozen/live source drift ' + name
    for name, h in m['inputs'].items(): assert sha(protocol / name if folder == 'quality-v1' else Path(name)) == h, 'Frozen input drift ' + name
    protocols[folder] = m

expected_failures = {'operator-red-v1': 1, 'typecheck-v1': 2, 'fold-proof-v1': 1}
for folder in root.iterdir():
    if not (folder / 'receipt.json').is_file(): continue
    code = read(folder / 'receipt.json')['exitCode']
    if folder.name in expected_failures: assert code == expected_failures[folder.name]
    elif folder.name in ['quality-development-results-v1', 'quality-fresh-results-v1']:
        rows = read(folder / 'artifacts/report.json')['results']
        assert code == (0 if all(r['childExitCode'] == 0 and r['status'] == 'evaluated' for r in rows) else 1)
    else: assert code == 0, folder
for folder in ['operator-green-v2', 'learned-proof-v1', 'fold-proof-v2', 'profile-controls-v1', 'weighted-controls-v1', 'evaluator-controls-v1', 'quality-rules-replay-v1', 'quality-replay-v1', 'fixed-reproduction-v1', 'typecheck-v13']:
    assert read(root / folder / 'receipt.json')['exitCode'] == 0
assert read(root / 'quality-rules-replay-v1/artifacts/report.json')['counts'] == {'matched': 16}
analysis = read(root / 'quality-analysis-v1/report.json'); probes = read(root / 'probe-independent-analysis-v1/report.json')
assert probes['status'] == 'passed' and len(probes['probes']) == 4
density = read(root / 'training-density-v1/report.json')
assert density['status'] == 'passed' and density['planned'] == 40
families = analysis['families']; assert len(families) == 2
for f in families:
    fm = protocols['quality-v1']['families'][f['phase']]
    assert f['plannedSlots'] == fm['slots'] and f['predeclaredComparisons'] == fm['comparisons']
    assert f['measuredSlots'] + len(f['resourceOrExecutionRows']) == f['plannedSlots']
    assert f['failureDemonstratedProfiles'] + f['unresolvedProfiles'] == f['measuredSlots']
replay = read(root / 'quality-replay-v1/artifacts/report.json')
assert replay['planned'] == 40 and replay['measured'] == sum(f['measuredSlots'] for f in families)
assert density['described'] == replay['measured']
assert all(c['status'] == 'passed' for c in replay['checks'] if c['status'] != 'not-measured')
fixed = read(root / 'fixed-reproduction-v1/artifacts/report.json'); assert fixed['status'] == 'passed' and len(fixed['checks']) == 2

scope = Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json')
assert sha(scope) == '04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for name, h in read(scope)['policySources'].items(): assert sha(Path(name)) == h
assets = read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for name, h in assets['compiledAssets'].items(): assert sha(Path(name)) == h
oracle = read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'))
install = read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for name, h in oracle['installedSourceHashes'].items(): assert sha(Path(install['target']) / name) == h
assert Path('docs/research/solver-accuracy-variance-baselines/outcome.md').is_file()
assert Path('.scratch/solver-accuracy-variance-baselines/issues/01-learned-responses-and-resolving.md').is_file()
assert Path('.scratch/solver-accuracy-variance-baselines/issues/02-unused-row-allocation.md').is_file()
paths = {Path(n) for n in previous['sourceHashes']} | {Path(n) for n in protocols['quality-v1']['sourceHashes']}
paths.update(p for folder in ['scripts/solver-accuracy-variance-baselines', 'docs/research/solver-accuracy-variance-baselines', '.scratch/solver-accuracy-variance-baselines'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
sources = {}
for p in sorted(paths):
    d = snapshot / 'source' / p; d.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(p, d); sources[p.as_posix()] = sha(d)
audit = {'status': 'passed', 'priorReceiptHashes': {p.as_posix(): sha(p) for p in parents}, 'historicalArtifactVersionsPreserved': len(historical), 'historicalArtifactsMatchFinalState': len(historical) - 1, 'historicalArtifactPathsUnchanged': len(historical) - 1, 'historicalPathResolutions': resolutions, 'parentSourceFilesUnchanged': 527, 'protocolSourceFilesMatchLive': {n: len(m['sourceHashes']) for n, m in protocols.items()}, 'frozenInputsAndCopiedWeightsMatch': True, 'scopeSourcesMatchLive': True, 'compiledAssetsMatchParentTestedReceipts': len(assets['compiledAssets']), 'oracleInstalledSourcesStillMatchWheel': len(oracle['installedSourceHashes']), 'unexplainedMismatches': [], 'navigation': 'Fresh mutable Ctemp graph copy riverlab-vr-nav-tsz0p6hb only; 1400token query over old/partial/prepathqualified data used as navigation, direct current source authoritative. No historical graph/cache mutated.'}
audit_path.write_text(json.dumps(audit, indent=2) + '\n', encoding='utf8')
artifacts = {p.as_posix(): {'sha256': sha(p), 'bytes': p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
raw = [r for folder in ['quality-development-results-v1', 'quality-fresh-results-v1'] for r in read(root / folder / 'artifacts/report.json')['results']]
receipt = {'schema': 'riverlab.variance-baselines-progress.v1', 'createdAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'broadAccuracyStatus': 'partial', 'goalComplete': False, 'goalControllerStatusAtRecording': 'active', 'previousGoalTurn': 'progress', 'productionEngine': 'general-range-dcfr-v9', 'productionPracticeRevision': 'shared-general-profile-v9', 'productionChanged': False, 'prototypeAdopted': False, 'defaultMilliseconds': 5000, 'ordinaryPracticeGradingEnabled': False, 'ordinaryPracticeCellsUngraded': 64, 'sourceBoundInheritedSoftwareEvidence': previous['sourceBoundInheritedSoftwareEvidence'], 'operatorProof': read(root / 'operator-green-v2/artifacts/report.json'), 'learnedPastProof': read(root / 'learned-proof-v1/artifacts/report.json'), 'chipFoldProof': read(root / 'fold-proof-v2/artifacts/report.json'), 'disabledProfileControls': read(root / 'profile-controls-v1/artifacts/report.json'), 'weightedSamplingControls': read(root / 'weighted-controls-v1/artifacts/report.json'), 'evaluationControls': read(root / 'evaluator-controls-v1/artifacts/report.json'), 'independentProbeAnalysis': probes, 'quality': analysis, 'originalPayoffReplay': replay, 'fixedCountReproduction': fixed, 'independentRulesCounts': {'matched': 16}, 'trainingResourcePhasesRetained': [{k: r.get(k) for k in ['slot', 'id', 'method', 'budgetKind', 'computeMs', 'diagnostics']} for r in raw if r.get('diagnostics', {}).get('phase') == 'resource-limit'], 'retainedHelperLimitations': 'Intentional red zero-implementation oracle failure, initial TS7022 local annotation failure and strict positive/negative-zero fold proof failure preserved with pre-fix source snapshots. Root-value diagnostic was extended with a distinct fresh-seed full action-regret probe; the measures are not interchangeable. All frozen source versions and all negative learned-critic results retained.', 'nextTicket': '.scratch/solver-accuracy-variance-baselines/issues/01-learned-responses-and-resolving.md', 'priorReceiptSha256': sha(parent), 'sourceHashes': sources, 'preservationAudit': audit, 'artifacts': artifacts, 'ownerDataUsed': False, 'visibleAppsUsed': False, 'projectDependenciesChanged': False, 'decision': 'Research-only estimator and chip-fold utility controls. No broad verification or product adoption follows from unbiasedness, variance, lookup coverage or absent fixed attacks. Continue conditional unilateral responses and source-bound actual per-action re-solving validation.', 'boundary': analysis['boundary']}
receipt['trainingDensity'] = density
receipt['nextTickets'] = ['.scratch/solver-accuracy-variance-baselines/issues/01-learned-responses-and-resolving.md', '.scratch/solver-accuracy-variance-baselines/issues/02-unused-row-allocation.md']
target.write_text(json.dumps(receipt, indent=2) + '\n', encoding='utf8')
print(json.dumps({'receipt': str(target), 'sha256': sha(target), 'sources': len(sources), 'artifacts': len(artifacts), 'historicalVersionsPreserved': len(historical)}), flush=True)

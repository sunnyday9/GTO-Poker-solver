"""Describe saved trainer row use; never interpret density as accuracy."""
from pathlib import Path
import collections, gzip, hashlib, json, statistics

root = Path('output/solver-accuracy-variance-baselines'); protocol = root / 'quality-v1'
read = lambda p: json.loads(p.read_text(encoding='utf8'))
out = root / 'training-density-v1'; assert not out.exists()
cases = read(protocol / 'cases.json'); rows = []
for slot, c in enumerate(cases):
    folder = 'quality-development-results-v1' if c['phase'] == 'development' else 'quality-fresh-results-v1'
    phase = read(root / folder / 'artifacts/report.json')
    r = next(r for r in phase['results'] if r['slot'] == slot)
    if r['status'] != 'evaluated':
        rows.append({'slot': slot, 'status': r['status']}); continue
    if c['trainingKind'] == 'frozen-reference':
        name = 'exact' if c['referenceCase']['method'] == 'v9' else 'context'
        path = protocol / c['profileDirectory'] / (name + '-checkpoint.json.gz')
    else: path = root / folder / 'artifacts' / f'slot-{slot:03d}' / 'trainer-checkpoint.json.gz'
    checkpoint = json.loads(gzip.decompress(path.read_bytes()))
    assert checkpoint['schema'] == 'riverlab.outcome-checkpoint.v1'
    nodes = [v for _, v in checkpoint['nodes']]
    n = len(nodes); no_updates = sum(v['visits'] == 0 for v in nodes)
    averages = sum(any(x > 0 for x in v['sums']) for v in nodes)
    empty = sum(v['visits'] == 0 and all(x == 0 for x in v['regrets'] + v['sums']) for v in nodes)
    assert empty == no_updates
    rootrows = read(root / folder / 'artifacts' / f'slot-{slot:03d}' / 'root.json')
    visits = [h['updates'] for h in rootrows] if all(type(h.get('updates')) is int for h in rootrows) else None
    root_updates = {'holdings': len(visits), 'minimum': min(visits), 'maximum': max(visits), 'median': statistics.median(visits), 'unweightedHistogram': dict(sorted(collections.Counter(visits).items()))} if visits else None
    rows.append({'slot': slot, 'id': c['id'], 'method': c['method'], 'budgetKind': c['budgetKind'], 'trainingKind': c['trainingKind'], 'status': 'described', 'checkpointSha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'completedEpisodes': checkpoint['episodes'], 'rows': n, 'rowsNeverUpdated': empty, 'neverUpdatedFraction': empty / n if n else None, 'rowsWithPositiveAverage': averages, 'positiveAverageFraction': averages / n if n else None, 'totalNodeUpdateVisits': sum(v['visits'] for v in nodes), 'rowsAtCapacity': n == checkpoint['maxNodes'], 'reportedExactRootUpdateVisits': root_updates})
report = {'status': 'passed', 'planned': len(cases), 'described': sum(r['status'] == 'described' for r in rows), 'results': rows, 'boundary': 'Descriptive checkpoint allocation/update accounting only. Never-updated rows were allocated on sampled paths for other updaters. Exact root visits are reported by saved policy lookups and summarized over holdings without weighting; context has no comparable per-holding visit report. Positive average counts, density and episodes are not coverage on the true prior, strategy accuracy, causal runtime attribution or evidence that deleting rows improves quality.'}
out.mkdir(); (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
print(json.dumps({'status': 'passed', 'planned': len(cases), 'described': report['described']}))

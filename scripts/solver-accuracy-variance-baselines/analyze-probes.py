"""Recompute empirical probe moments from preserved little-endian doubles."""
from pathlib import Path
import hashlib, json, math, statistics, struct

root = Path('output/solver-accuracy-variance-baselines')
out = root / 'probe-independent-analysis-v1'
assert not out.exists()
read = lambda p: json.loads(p.read_text(encoding='utf8'))
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
checked = 0


def moment(xs):
    assert len(xs) > 1 and all(math.isfinite(x) for x in xs)
    return {'mean': statistics.fmean(xs), 'sampleVariance': statistics.variance(xs), 'maximumAbsolute': max(map(abs, xs))}


def close(actual, expected):
    global checked
    for key, value in actual.items():
        assert math.isclose(value, expected[key], rel_tol=1e-10, abs_tol=1e-7), (key, value, expected[key])
        checked += 1


results = []; paired = {}
for folder, kind in [('probe-results-v1', 'root'), ('probe-target-results-v1', 'root'), ('probe-fold-results-v1', 'fold'), ('probe-regrets-results-v1', 'regret')]:
    base = root / folder / 'artifacts'; original = read(base / 'report.json')
    assert original['status'] == 'passed'; groups = []
    for r in original['results']:
        path = base / (r['id'] + '-estimates.f64')
        width = 4 if kind == 'root' else 8 if kind == 'fold' else r['rawWidth']
        rows = list(struct.iter_unpack('<' + 'd' * width, path.read_bytes()))
        assert len(rows) == sum(g['samples'] for g in r['groups'])
        offset = 0
        for g in r['groups']:
            selected = rows[offset: offset + g['samples']]; offset += g['samples']
            assert all(row[0] == g['rangeIndex'] for row in selected)
            if kind == 'root':
                zero = moment([row[1] for row in selected]); learned = moment([row[2] for row in selected])
                close(zero, g['zero']); close(learned, g['learned'])
                ratio = learned['sampleVariance'] / zero['sampleVariance']
                close({'varianceRatio': ratio}, g)
                key = (r['id'], g['rangeIndex'])
                same = [(row[0], row[1], row[3]) for row in selected]
                if folder == 'probe-results-v1': paired[key] = same
                else: assert paired[key] == same, 'Role-change zero/control rows changed'
                summary = {'zero': zero, 'learned': learned, 'varianceRatio': ratio}
            elif kind == 'fold':
                methods = [moment([row[i + 1] for row in selected]) for i in range(4)]
                for a, b in zip(methods, g['methods']): close(a, b)
                ratios = [a['sampleVariance'] / methods[0]['sampleVariance'] for a in methods]
                for a, b in zip(ratios, g['varianceRatios']): assert math.isclose(a, b, rel_tol=1e-10)
                work = [sum(row[i] for row in selected) for i in [6, 7]]
                assert work == [g['originalTransitions'], g['cutTransitions']]
                assert all(row[6].is_integer() and row[7].is_integer() and 0 <= row[7] <= row[6] for row in selected)
                if not r['chip']: assert all(row[1] == row[2] == row[3] == row[4] and row[6] == row[7] for row in selected)
                summary = {'methods': methods, 'varianceRatios': ratios, 'originalTransitions': work[0], 'cutTransitions': work[1], 'transitionRatio': work[1] / work[0]}
            else:
                actions = len(r['actions']); methods = []
                assert width == 2 + 5 * (1 + actions)
                for i, expected in enumerate(g['methods']):
                    at = 2 + i * (1 + actions)
                    value = moment([row[at] for row in selected]); close(value, expected['rootValue'])
                    regrets = [moment([row[at + 1 + a] for row in selected]) for a in range(actions)]
                    for a, b in zip(regrets, expected['regrets']): close(a, b)
                    trace = sum(a['sampleVariance'] for a in regrets); maximum = max(a['sampleVariance'] for a in regrets)
                    close({'regretVarianceTrace': trace, 'maximumRegretVariance': maximum}, expected)
                    methods.append({'name': expected['name'], 'rootValue': value, 'regrets': regrets, 'regretVarianceTrace': trace, 'maximumRegretVariance': maximum})
                ratios = [a['regretVarianceTrace'] / methods[0]['regretVarianceTrace'] for a in methods]
                maxima = [a['maximumRegretVariance'] / methods[0]['maximumRegretVariance'] for a in methods]
                for a, b in zip(ratios, g['regretTraceRatios']): assert math.isclose(a, b, rel_tol=1e-10)
                for a, b in zip(maxima, g['maximumRegretVarianceRatios']): assert math.isclose(a, b, rel_tol=1e-10)
                if not r['chip']:
                    assert all(tuple(row[2:2+1+actions]) == tuple(row[2+i*(1+actions):2+(i+1)*(1+actions)]) for row in selected for i in [3, 4])
                summary = {'methods': methods, 'regretTraceRatios': ratios, 'maximumRegretVarianceRatios': maxima}
            groups.append({'id': r['id'], 'rangeIndex': g['rangeIndex'], 'cards': g['cards'], 'samples': len(selected), **summary})
        assert offset == len(rows)
    results.append({'folder': folder, 'kind': kind, 'reportSha256': sha(base / 'report.json'), 'groups': groups})

report = {'status': 'passed', 'scalarMomentChecks': checked, 'probes': results, 'roleChangePairedZeroRowsIdentical': True, 'boundary': 'Independent empirical moment recomputation only. The first three probes report root-value variance; the fresh fourth probe measures full root action-regret covariance trace and maximum coordinate variance. No formal variance confidence, strategy-quality grade, gain bound or Nash conclusion.'}
out.mkdir(); (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
print(json.dumps({'status': 'passed', 'probes': len(results), 'strata': sum(len(r['groups']) for r in results), 'scalarMomentChecks': checked}))

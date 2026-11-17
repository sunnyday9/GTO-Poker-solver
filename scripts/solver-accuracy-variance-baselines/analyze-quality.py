"""Independent raw-payoff accounting. Never trains or modifies a profile."""
from pathlib import Path
import collections, hashlib, json, math, statistics, struct, sys

ROOT = Path('output/solver-accuracy-variance-baselines')
read = lambda p: json.loads(p.read_text(encoding='utf8'))
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()


def root_scale(c):
    p = c['position']
    if p['objective'] == 'icm':
        return sum(p['payouts'])
    # Narrow independent accounting: no folded/all-in players in declared roots.
    n = len(p['stacks']); left = list(p['stacks']); paid = [0] * n
    bets = [0] * n; acted = set(); street = 0
    def post(actor, amount, live):
        value = min(left[actor], amount)
        left[actor] -= value; paid[actor] += value
        if live: bets[actor] += value
    for actor in range(n): post(actor, p['ante'], False)
    sb = p['button'] if n == 2 else (p['button'] + 1) % n
    bb = (sb + 1) % n
    post(sb, p['smallBlind'], True); post(bb, p['bigBlind'], True)
    actor = p['button'] if n == 2 else (bb + 1) % n
    current = p['bigBlind']
    for action in p['actions']:
        if action.startswith('r:'):
            target = int(action[2:]); assert target > current
            amount = target - bets[actor]; current = target; acted = set()
        elif action == 'call':
            amount = current - bets[actor]; assert amount > 0
        elif action == 'check':
            amount = 0; assert current == bets[actor]
        else: raise AssertionError('Independent root accounting excludes folds')
        assert 0 <= amount < left[actor], 'Declared roots exclude all-ins'
        left[actor] -= amount; paid[actor] += amount; bets[actor] += amount
        acted.add(actor)
        if len(acted) == n and all(b == current for b in bets):
            street += 1; current = 0; bets = [0] * n; acted = set()
            actor = (p['button'] + 1) % n
        else: actor = (actor + 1) % n
    assert street == {'preflop': 0, 'flop': 1, 'turn': 2, 'river': 3}[p['street']]
    return sum(paid)


def coverage(groups):
    out = {k: sum(g[k] for g in groups) for k in ['visits', 'exact', 'abstract', 'untrained']}
    assert out['visits'] == out['exact'] + out['abstract'] + out['untrained']
    out['trainedRate'] = (out['exact'] + out['abstract']) / out['visits'] if out['visits'] else None
    return out


def analyze(phase, folder):
    protocol = ROOT / 'quality-v1'; m = read(protocol / 'manifest.json')
    cases = read(protocol / 'cases.json'); report = read(ROOT / folder / 'artifacts/report.json')
    family = m['families'][phase]; rows = report['results']; planned = [(i, c) for i, c in enumerate(cases) if c['phase'] == phase]
    assert len(rows) == len(planned) == family['slots']
    assert report['manifestSha256'] == sha(protocol / 'manifest.json')
    results = []; resources = []; count = 0
    for (slot, c), r in zip(planned, rows):
        assert r['slot'] == slot and all(c[k] == r[k] for k in ['id', 'method', 'phase', 'seed', 'budgetKind', 'trainingKind'])
        if r['status'] != 'evaluated':
            resources.append({k: r.get(k) for k in ['slot', 'id', 'method', 'budgetKind', 'status', 'childExitCode', 'error', 'timeout']})
            continue
        assert r['grade'] is None and r['manifestSha256'] == sha(protocol / 'manifest.json')
        assert r['frozenProfileVerified'] and r['scale'] == root_scale(c)
        players = len(c['position']['stacks']); n = c['samples']; stride = 1 + len(m['deviations'])
        original = ROOT / folder / 'artifacts' / f'slot-{slot:03d}'
        values = [v[0] for v in struct.iter_unpack('<d', (original / 'held-out-payoffs.f64').read_bytes())]
        assert len(values) == n * players * stride and all(math.isfinite(v) for v in values)
        span = sum(c['position']['stacks']) if c['position']['objective'] == 'chip-ev' else c['position']['payouts'][0]
        assert r['payoffSpan'] == span
        depth = sum(c['position']['stacks']) + 5 * players
        allowance = 2 * depth * span * (1e-8 + 4 * 30 * 30 * 2**-52 + 29 / 2**53)
        for i in range(n): assert abs(sum(values[(i * players + p) * stride] for p in range(players))) < 1e-6
        attacks = []
        for p in range(players):
            base = [values[(i * players + p) * stride] for i in range(n)]
            assert math.isclose(statistics.fmean(base), r['baselineValues'][p]['mean'], abs_tol=1e-8, rel_tol=1e-11)
            for d, deviation in enumerate(m['deviations']):
                gains = [values[(i * players + p) * stride + d + 1] - base[i] for i in range(n)]
                assert all(abs(g) <= span + 1e-6 for g in gains)
                mean = statistics.fmean(gains); variance = statistics.variance(gains)
                log = math.log(2 / family['perBoundDelta'])
                radius = math.sqrt(2 * variance * log / n) + 14 * span * log / (3 * (n - 1))
                js = next(a for a in r['attacks'] if a['player'] == p and a['deviation'] == deviation)
                for key, actual, tol in [('mean', mean, 1e-8), ('sampleVariance', variance, 1e-5), ('radius', radius, 1e-7)]:
                    assert math.isclose(actual, js[key], abs_tol=tol, rel_tol=1e-10), (slot, p, deviation, key)
                lower = max(-span, mean - radius - allowance); upper = min(span, mean + radius + allowance)
                attacks.append({'player': p, 'deviation': deviation, 'mean': mean, 'sampleVariance': variance, 'nominalRadius': radius, 'lowerWithSensitivity': lower, 'upperWithSensitivity': upper, 'pointPercent': 100 * mean / r['scale'], 'lowerPercent': 100 * lower / r['scale'], 'upperPercent': 100 * upper / r['scale'], 'failureDemonstrated': lower > m['gateFraction'] * r['scale']})
                count += 1
        root = read(original / 'root.json'); mass = sum(h['weight'] for h in root)
        assert mass > 0 and all(math.isfinite(h['weight']) and h['weight'] > 0 for h in root)
        rootmass = {k: 0.0 for k in ['exact', 'context', 'uniform']}
        for h in root:
            key = 'exact' if h.get('covered') else 'context' if h.get('abstractCovered') else 'uniform'
            rootmass[key] += h['weight'] / mass
        assert math.isclose(sum(rootmass.values()), 1, abs_tol=1e-10)
        cov = r['onPolicyCoverage']; post = [v for k, v in cov.items() if int(k) > 0]; future = [v for k, v in cov.items() if int(k) > len(c['position']['board'])]
        results.append({k: r[k] for k in ['slot', 'id', 'method', 'phase', 'budgetKind', 'trainingKind', 'seed', 'diagnostics', 'computeMs', 'historicalComputeMs', 'profileFingerprint', 'weightedJoint']} | {'status': 'failure-demonstrated' if any(a['failureDemonstrated'] for a in attacks) else 'unresolved', 'grade': None, 'worst': max(attacks, key=lambda a: a['lowerWithSensitivity']), 'attacks': attacks, 'rootRangeMass': rootmass, 'postflopCoverage': coverage(post), 'futureStreetCoverage': coverage(future), 'nonrootCoverage': coverage([r['continuationCoverage']]), 'onPolicyCoverage': cov, 'maxEvaluationDepth': r['maxEvaluationDepth'], 'numericalSensitivityAllowance': allowance, 'looseGlobalDecisionBound': depth, 'allWeightsFrozenDuringEvaluation': True})
    assert count == sum(len(cases[r['slot']]['position']['stacks']) * len(m['deviations']) for r in results)
    return {'phase': phase, 'plannedSlots': family['slots'], 'measuredSlots': len(results), 'predeclaredComparisons': family['comparisons'], 'comparisonsIndependentlyRecomputed': count, 'alpha': family['alpha'], 'perBoundDelta': family['perBoundDelta'], 'failureDemonstratedProfiles': sum(r['status'] == 'failure-demonstrated' for r in results), 'unresolvedProfiles': sum(r['status'] == 'unresolved' for r in results), 'resourceOrExecutionRows': resources, 'allChildExitCodesZero': all(r.get('childExitCode') == 0 for r in rows), 'results': results}


if __name__ == '__main__':
    # Accept one phase for an intermediate analysis without requiring the other.
    which = sys.argv[1] if len(sys.argv) > 1 else 'all'
    out = ROOT / ('quality-analysis-v1' if which == 'all' else f'quality-{which}-analysis-v1')
    assert not out.exists()
    phases = [('development', 'quality-development-results-v1'), ('fresh-weighted-challenge', 'quality-fresh-results-v1')]
    results = [analyze(p, f) for p, f in phases if which in ['all', p]]; assert results
    report = {'status': 'partial', 'families': results, 'productionChanged': False, 'ordinaryPracticeGradingEnabled': False, 'boundary': 'Two separately frozen nominal families with conservative global-depth numerical sensitivity. Fixed attacks are lower bounds, never exact exploitability or absent-attack passes. Between-method differences are descriptive; historical references are not fresh timing replications. Frozen profile evaluation does not verify repeated re-solving.'}
    out.mkdir(); (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
    print(json.dumps([{k: f[k] for k in ['phase', 'plannedSlots', 'measuredSlots', 'comparisonsIndependentlyRecomputed', 'failureDemonstratedProfiles', 'unresolvedProfiles', 'resourceOrExecutionRows']} for f in results]))

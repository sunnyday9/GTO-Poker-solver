"""Independent raw-payoff analysis; no model training or outcome selection."""
from pathlib import Path
import collections, hashlib, json, math, statistics, struct, sys

ROOT = Path('output/solver-accuracy-deferred-allocation')
read = lambda p: json.loads(p.read_text(encoding='utf8'))
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()


def root_pot(p):
    # All declared prefixes exclude folds and all-ins. Independently account
    # for contributions, including the fresh root's off-menu public raise.
    n = len(p['stacks']); left = list(p['stacks']); paid = [0]*n
    bets = [0]*n; acted = set(); street = 0
    def post(actor, amount, live):
        value = min(left[actor], amount)
        left[actor] -= value; paid[actor] += value
        if live: bets[actor] += value
    for actor in range(n): post(actor, p['ante'], False)
    sb = p['button'] if n == 2 else (p['button']+1) % n
    bb = (sb+1) % n
    post(sb, p['smallBlind'], True); post(bb, p['bigBlind'], True)
    actor = p['button'] if n == 2 else (bb+1) % n
    current = p['bigBlind']
    for action in p['actions']:
        if action.startswith('r:'):
            target = int(action[2:]); assert target > current
            amount = target-bets[actor]; current = target; acted = set()
        elif action == 'call':
            amount = current-bets[actor]; assert amount > 0
        elif action == 'check':
            amount = 0; assert current == bets[actor]
        else: raise AssertionError('Prefix outside independent accounting scope')
        assert 0 <= amount < left[actor]
        left[actor] -= amount; paid[actor] += amount; bets[actor] += amount
        acted.add(actor)
        if len(acted) == n and all(b == current for b in bets):
            street += 1; current = 0; bets = [0]*n; acted = set()
            actor = (p['button']+1) % n
        else: actor = (actor+1) % n
    assert street == {'preflop':0, 'flop':1, 'turn':2, 'river':3}[p['street']]
    return sum(paid)


def coverage(groups):
    out = {k: sum(g[k] for g in groups) for k in ['visits','exact','abstract','untrained']}
    assert out['visits'] == out['exact']+out['abstract']+out['untrained']
    out['trainedVisitRate'] = (out['exact']+out['abstract'])/out['visits'] if out['visits'] else None
    return out


def analyze(out, partial=False):
    protocol = ROOT/'matrix-v1'; m = read(protocol/'manifest.json')
    cases = read(protocol/'cases.json'); manifest_sha = sha(protocol/'manifest.json')
    assert manifest_sha == 'e678e7dc08af55ef37393969912dee9ab4be994e45fd0c1e4f46785bc9029eb7'
    assert not out.exists(); out.mkdir(parents=True)
    records = {}; jobs = []; pending = []
    for phase in m['phaseOrder']:
        folder = ROOT/(phase+'-results-v1')
        if not (folder/'receipt.json').exists():
            assert partial, 'Missing phase '+phase
            pending.append(phase); continue
        report = read(folder/'artifacts/report.json')
        assert report['manifestSha256'] == manifest_sha and report['phase'] == phase
        assert len(report['jobs']) == 2 and len(report['results']) == 4
        assert read(folder/'receipt.json')['exitCode'] == (0 if all(r['status']=='evaluated' for r in report['results']) and all(j['childExitCode']==0 for j in report['jobs']) else 1)
        jobs.extend(report['jobs'])
        for r in report['results']:
            key = (r['slot'], r['output']); assert key not in records
            records[key] = r
    results = []; resources = []; total = collections.Counter()
    for slot,c in enumerate(cases):
        pair = []
        for output in ['average','current']:
            if (slot,output) not in records:
                assert partial; continue
            r = records[(slot,output)]
            assert all(c[k] == r[k] for k in ['id','family','phase','allocation','representation','seed','budgetKind'])
            assert r['grade'] is None
            if r['status'] != 'evaluated':
                resources.append({k:r.get(k) for k in ['slot','output','id','family','phase','allocation','representation','budgetKind','status','childExitCode','error','timeout']}); continue
            pair.append(r); assert r['manifestSha256'] == manifest_sha and r['weightsFrozenDuringEvaluation']
            position = c['position']; players = len(position['stacks']); n = c['samples']
            names = ['fold','passive','min-raise','max-raise']
            if c['id'] in ['broad-preflop-9way-100bb-icm','fresh-four-flop-40bb-chip-ev']:
                names += ['historical-response-189201','historical-response-189203']
            assert r['deviations'] == names
            stride = 1+len(names); family = m['families'][c['family']]
            directory = ROOT/(c['phase']+'-results-v1')/'artifacts'/f'slot-{slot:03d}'
            assert sha(directory/'trainer-state.json.gz') == r['checkpointSha256']
            if c['allocation'] == 'deferred': assert sha(directory/'menu-state.json.gz') == r['menuStateSha256']
            rawfile = directory/output/'held-out-payoffs.f64'
            values = [v[0] for v in struct.iter_unpack('<d',rawfile.read_bytes())]
            assert len(values) == n*players*stride and all(math.isfinite(v) for v in values)
            span = sum(position['stacks']) if position['objective']=='chip-ev' else position['payouts'][0]
            pot = root_pot(position); scale = pot if position['objective']=='chip-ev' else sum(position['payouts'])
            assert r['payoffSpan'] == span and r['scale'] == scale
            depth = sum(position['stacks'])+5*players
            sensitivity = 2*depth*span*(1e-8+4*30*30*2**-52+29/2**53)
            for i in range(n): assert abs(sum(values[(i*players+p)*stride] for p in range(players))) < 1e-6
            assert r['trialConservationChecks'] == n*players*len(names)
            assert r['maximumEvaluationDepth'] <= m['limits']['maximumEvaluationSteps']
            attacks = []; assert len(r['comparisons']) == players*len(names)
            for p in range(players):
                base = [values[(i*players+p)*stride] for i in range(n)]
                assert max(base)-min(base) <= span+1e-6
                assert math.isclose(statistics.fmean(base),r['baselineValues'][p]['mean'],abs_tol=1e-8,rel_tol=1e-11)
                for d,name in enumerate(names):
                    gains = [values[(i*players+p)*stride+d+1]-base[i] for i in range(n)]
                    assert all(abs(v)<=span+1e-6 for v in gains)
                    mean = statistics.fmean(gains); variance = statistics.variance(gains)
                    log = math.log(2/family['perBoundDelta'])
                    radius = math.sqrt(2*variance*log/n)+14*span*log/(3*(n-1))
                    js = [a for a in r['comparisons'] if a['player']==p and a['deviation']==name]; assert len(js)==1
                    for k,v,tol in [('mean',mean,1e-8),('sampleVariance',variance,1e-5),('radius',radius,1e-7)]:
                        assert math.isclose(v,js[0][k],abs_tol=tol,rel_tol=1e-10),(slot,output,p,name,k)
                    lower = max(-span,mean-radius-sensitivity); upper = min(span,mean+radius+sensitivity)
                    attacks.append({'player':p,'deviation':name,'mean':mean,'sampleVariance':variance,'nominalRadius':radius,'lowerWithSensitivity':lower,'upperWithSensitivity':upper,'pointPercent':100*mean/scale,'lowerPercent':100*lower/scale,'upperPercent':100*upper/scale,'failureDemonstrated':lower>m['gateFraction']*scale})
                    total[c['family']] += 1
            cov = r['onPolicyCoverage']
            result = {k:r[k] for k in ['slot','output','id','family','phase','allocation','representation','seed','budgetKind','computeMs','diagnostics','checkpointFingerprint','checkpointSha256','menuFingerprint','menuStateSha256','maximumObservedTrainingHeap','heapMonitorSamples','trainingMemorySnapshot','coverageBasis','evaluationMs']}
            result.update(status='failure-demonstrated' if any(a['failureDemonstrated'] for a in attacks) else 'unresolved',grade=None,scale=scale,rootPot=pot,payoffSpan=span,worst=max(attacks,key=lambda a:a['lowerWithSensitivity']),attacks=attacks,onPolicyCoverage=cov,nonrootCoverage=coverage([r['continuationCoverage']]),futureStreetCoverage=coverage([v for k,v in cov.items() if int(k)>len(position['board'])]),numericalSensitivityAllowance=sensitivity,looseGlobalDecisionBound=depth,rawSha256=sha(rawfile))
            results.append(result)
        if len(pair)==2:
            for k in ['checkpointFingerprint','checkpointSha256','menuFingerprint','menuStateSha256','computeMs','diagnostics','trainingMemorySnapshot']:
                assert pair[0][k] == pair[1][k],(slot,k)
    families = {}
    for name,f in m['families'].items():
        rows = [r for r in results if r['family']==name]; rr = [r for r in resources if r['family']==name]
        if not partial: assert len(rows)+len(rr)==f['profiles']
        families[name] = {**f,'measuredProfiles':len(rows),'measuredComparisons':total[name],'failureDemonstratedProfiles':sum(r['status']=='failure-demonstrated' for r in rows),'unresolvedProfiles':sum(r['status']=='unresolved' for r in rows),'resourceOrExecutionProfiles':len(rr)}
    if not partial: assert len(records)==80 and len(jobs)==40
    report = {'status':'partial','plannedTrainingJobs':40,'completedDriverJobs':len(jobs),'plannedProfiles':80,'measuredProfiles':len(results),'families':families,'pendingPhases':pending,'results':results,'resourceOrExecutionRows':resources,'jobs':jobs,'manifestSha256':manifest_sha,'productionChanged':False,'prototypeAdopted':False,'boundary':'Raw baseline vectors independently conserve utility; target-only trial payoffs allow independent bounds/moments, while all-player trial conservation is a runtime evaluator assertion. Fixed and historical attacks lower-bound gains only. No absent-attack passes; nominal families separate. Average/current share one training job and different coverage bases. Heap maxima sampled, numeric/menu capacities differ. Lookup-profile tests do not verify actual per-action re-solving.'}
    (out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(json.dumps({k:report[k] for k in ['plannedProfiles','measuredProfiles','families','pendingPhases','resourceOrExecutionRows']}))


if __name__ == '__main__':
    analyze(Path(sys.argv[1]), '--partial' in sys.argv[2:])

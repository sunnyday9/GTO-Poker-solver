from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-suits');target=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-prototype-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parentpath=Path('output/solver-accuracy-broad-vectors/progress-receipt-v1.json');parent=json.loads(parentpath.read_text());basepath=Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json');base=json.loads(basepath.read_text());bad=[]
for name,digest in base['frozenSourceHashes'].items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
for name,digest in parent['sourceHashes'].items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
historical={}
for prior in [parent,base,json.loads(Path('output/solver-accuracy-broad/progress-receipt-v1.json').read_text())]:
 for name,v in prior['artifacts'].items():
  digest=v['sha256'] if isinstance(v,dict) else v
  if name in historical and historical[name]!=digest:raise RuntimeError('Conflicting old artifact '+name)
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
assert not bad,bad
checks={}
for folder in ['group-check-v1','profile-check-v1','operator-check-v1','br-check-v2','equivariance-check-v1','fast-check-v1']:
 r=json.loads((root/folder/'artifacts/report.json').read_text());assert r['status']=='passed';checks[folder]=r['status']
assert json.loads((root/'typecheck-v2/receipt.json').read_text())['exitCode']==0
pilot=json.loads((root/'development-results-v1/artifacts/report.json').read_text());offline=json.loads((root/'fast-offline-results-v2/artifacts/report.json').read_text());assert len(pilot['results'])==10 and len(offline['results'])==8;assert all(r['childExitCode']==0 for r in pilot['results']+offline['results'])
summary=[]
for r in offline['results']:
 d=r['diagnostics'];c=r['finalCoverage'];summary.append({'id':r['id'],'engine':r['engine'],'phase':d['phase'],'updates':d['updates'],'informationSets':d['informationSets'],'elapsedMs':d['elapsedMs'],'rootCovered':d['rootCovered'],'coverageSamples':c['samples'],'untrainedDecisionFraction':c['decisionWeightedUntrainedFraction'],'postflopDecisions':sum(s['decisions'] for s in c['streets'][1:]),'trainedPostflopDecisions':sum(s['decisions']-s['untrained'] for s in c['streets'][1:]),'completedTrajectories':c['terminal'],'truncated':c['truncated']})
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for folder in ['scripts/solver-accuracy-suits','docs/research/solver-accuracy-suits','.scratch/solver-accuracy-suits'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path('package.json'),Path('package-lock.json')];hashes={}
for p in paths:
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
audit={'status':'passed','baseReceiptSha256':sha(basepath),'parentReceiptSha256':sha(parentpath),'baseFrozenSourcesUnchanged':len(base['frozenSourceHashes']),'parentFrozenSourcesUnchanged':len(parent['sourceHashes']),'historicalArtifactsUnchanged':len(historical),'mismatches':bad}
auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
report={'schema':'riverlab.exact-suit-investigation-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionSourceChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'prototypeAdopted':False,'decision':'Retain exact suit-sharing prototype; do not claim broad accuracy or adopt from coverage alone. Next frontier is continuation modeling and independent deviation evaluation.','checks':checks,'activePrototypeTypecheckExitCode':0,'historicalBrV1ExcludedFromActiveTypecheck':True,'exposedPilotSlots':10,'fastAndOfflineSlots':8,'fastAndOfflineSummary':summary,'priorReceiptSha256':sha(parentpath),'sourceHashes':hashes,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'researchTask':'/root/continuation_research','boundary':'Exact input group, frozen quotient operator, invariant-opponent finite BR and utility/action equivariance checked. State growth improves, but0/2328fresh postflop decisions trained across matched5s/60s probes. No preflop grade, broad equilibrium certificate, arbitrary custom valuation support or coherent whole-hand re-solving verification.'}
target.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(hashes),'artifacts':len(artifacts),'audit':audit}))

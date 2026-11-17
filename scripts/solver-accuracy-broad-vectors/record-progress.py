from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-broad-vectors');receipt=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-prototype-source-v1';assert not any(p.exists() for p in [receipt,auditpath,snapshot])
basepath=Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json');base=json.loads(basepath.read_text());bad=[]
for name,digest in base['frozenSourceHashes'].items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
historical={}
for path in [basepath,Path('output/solver-accuracy-broad/progress-receipt-v1.json')]:
 prior=json.loads(path.read_text())
 for name,value in prior['artifacts'].items():
  digest=value['sha256'] if isinstance(value,dict) else value
  if name in historical and historical[name]!=digest:raise RuntimeError('Conflicting historical artifact '+name)
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
assert not bad,bad
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for folder in ['scripts/solver-accuracy-broad-vectors','docs/research/solver-accuracy-broad-vectors','.scratch/solver-accuracy-broad-vectors'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path('package.json'),Path('package-lock.json')]
sources={}
for p in paths:
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
audit={'status':'passed','baseReceiptSha256':sha(basepath),'baseSourcesUnchanged':len(base['frozenSourceHashes']),'historicalArtifactsUnchanged':len(historical),'mismatches':bad,'currentSourceSnapshot':snapshot.as_posix()}
auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
results=lambda folder:json.loads((root/folder/'artifacts/report.json').read_text())
checks={folder:results(folder)['status'] for folder in ['math-results-v1','operator-check-v2','sampler-check-v2','feasible-operator-check-v1','feasible-sampler-check-v1','holdem-feasible-check-v1','final-coverage-check-v2']};assert all(v=='passed' for v in checks.values())
assert json.loads((root/'typecheck-v3/receipt.json').read_text())['exitCode']==0
coverage=results('final-coverage-results-v1');assert len(coverage['results'])==6 and all(r['childExitCode']==0 for r in coverage['results'])
fresh=results('fresh-process-results-v1');assert len(fresh['results'])==10 and all(r['childExitCode']==0 for r in fresh['results'])
summary=[{'id':r['id'],'engine':r['engine'],'phase':r['diagnostics']['phase'],'rootCovered':r['diagnostics']['rootCovered'],'samples':r['finalCoverage']['samples'],'untrainedContinuationTrajectories':r['finalCoverage']['anyContinuationUntrained'],'decisionWeightedUntrainedFraction':r['finalCoverage']['decisionWeightedUntrainedFraction'],'sampledPostflopDecisions':sum(s['decisions'] for s in r['finalCoverage']['streets'][1:]),'sampledPostflopUntrained':sum(s['untrained'] for s in r['finalCoverage']['streets'][1:])} for r in coverage['results']]
report={'schema':'riverlab.conditional-vector-investigation-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'usageLimited','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionSourceChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'prototypeAdopted':False,'decision':'Do not adopt; correct frozen expectation does not resolve broad continuation coverage or strategy accuracy.','checks':checks,'prototypeTypecheckExitCode':0,'freshProcessDevelopmentSlots':10,'finalPolicyCoverageSlots':6,'finalPolicyCoverageSummary':summary,'priorReceiptSha256':sha(basepath),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'backgroundIndependentSourceReview':'pending_init','boundary':'Frozen finite-operator and wrapper checks pass. Exposed pilots only; all3072fresh uniform physical rollout paths hit untrained continuation and every sampledpostflop row is untrained. No exploitability, multiplayer equilibrium, native TexasSolver multiway/preflop or coherent whole-hand re-solving certificate.'}
receipt.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({'receipt':receipt.as_posix(),'sha256':sha(receipt),'artifacts':len(artifacts),'sources':len(sources),'preservationAudit':audit}))

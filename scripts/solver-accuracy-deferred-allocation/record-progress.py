"""Seal this research stage only after every declared job and check is retained."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil

read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while block:=f.read(1024*1024):h.update(block)
 return h.hexdigest()

root=Path('output/solver-accuracy-deferred-allocation');target=root/'progress-receipt-v1.json';audit_path=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1'
assert not any(p.exists()for p in [target,audit_path,snapshot])
parent=Path('output/solver-accuracy-unilateral-responses/progress-receipt-v1.json')
assert sha(parent)=='c34dd4ec3e95a4048a0b8aed439c15ee216159f225d68f5bd60bbbe5ad98f83e'
previous=read(parent);parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256']if isinstance(v,dict)else v
  assert n not in historical or historical[n]==h
  historical[n]=h
assert len(historical)==25384
resolutions=previous['preservationAudit']['historicalPathResolutions'];assert set(resolutions)=={'CONTEXT.md'}
for n,v in resolutions.items():assert historical[n]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(n))==v['liveSha256']
def check(item):
 n,h=item;p=Path(resolutions[n]['preservedAt'])if n in resolutions else Path(n)
 assert sha(p)==h,'Historical drift '+n
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
assert len(previous['sourceHashes'])==597
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
protocol=root/'matrix-v1';m=read(protocol/'manifest.json')
assert sha(protocol/'manifest.json')=='e678e7dc08af55ef37393969912dee9ab4be994e45fd0c1e4f46785bc9029eb7'and len(m['sourceHashes'])==616
for n,h in m['sourceHashes'].items():assert sha(protocol/'source'/n)==h and sha(Path(n))==h,'Frozen/live source drift '+n
for n,h in m['inputs'].items():assert sha(protocol/n)==h,'Frozen input drift '+n
assert read(root/'allocation-red-v1/receipt.json')['exitCode']==1
for n,h in read(root/'red-source-v1/manifest.json').items():assert sha(root/'red-source-v1'/n)==h
for folder in ['allocation-green-v1','operator-controls-v1','profile-controls-v1','profile-controls-v2','evaluation-controls-v1','state-io-controls-v1','typecheck-v1','typecheck-v2','typecheck-v3','typecheck-v4','typecheck-v5','freeze-v1','rules-export-v1','rules-replay-v1','halfway-analysis-command-v1','halfway-summary-command-v1','replay-smoke-v1','analysis-command-v1','replay-v1','summary-command-v1']:
 assert read(root/folder/'receipt.json')['exitCode']==0,folder
rules=read(root/'rules-replay-v1/artifacts/report.json');assert rules['counts']=={'matched':20}
analysis=read(root/'analysis-v1/report.json');assert analysis['plannedProfiles']==80 and analysis['measuredProfiles']+len(analysis['resourceOrExecutionRows'])==80 and not analysis['pendingPhases']
raw=[];jobs=[]
for phase in m['phaseOrder']:
 report=read(root/(phase+'-results-v1')/'artifacts/report.json');assert len(report['results'])==4 and len(report['jobs'])==2
 raw.extend(report['results']);jobs.extend(report['jobs'])
 expected=0 if all(r['status']=='evaluated'for r in report['results'])and all(j['childExitCode']==0 for j in report['jobs'])else 1
 assert read(root/(phase+'-results-v1')/'receipt.json')['exitCode']==expected
assert len(raw)==80 and len(jobs)==40
assert sum(f['measuredComparisons']for f in analysis['families'].values())==sum(len(r['attacks'])for r in analysis['results'])
replay=read(root/'replay-v1/artifacts/report.json');assert replay['planned']==80 and replay['measured']==analysis['measuredProfiles']
assert all(r['status']in ['passed','not-measured']for r in replay['checks'])
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json')
assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
assets=read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h
oracle=read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'));install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for n,h in oracle['installedSourceHashes'].items():assert sha(Path(install['target'])/n)==h
assert Path('docs/research/solver-accuracy-deferred-allocation/outcome.md').is_file()
assert Path('.scratch/solver-accuracy-deferred-allocation/issues/01-next-accuracy-frontier.md').is_file()
source_audits={
 'docs/research/solver-accuracy-deferred-allocation/source-structure-audit.md':'92dc13a44a222f2c39e2c66aa72e0f4640ebb3d1917eca2faf944673736206ca',
 'docs/research/solver-accuracy-deferred-allocation/action-enumeration-frontier.md':'dfb02a47612037ef3ca22dc08bb8446779e6ba550d3467342f72392ab534d62b',
 'docs/research/solver-accuracy-deferred-allocation/regret-clock-audit.md':'bae6deb192be9695ad8e08e992abb6a5b22d2a5d79d8af07966c288b793a2c1e'}
for n,h in source_audits.items():assert sha(Path(n))==h
paths={Path(n)for n in m['sourceHashes']}
paths.update(p for folder in ['scripts/solver-accuracy-deferred-allocation','docs/research/solver-accuracy-deferred-allocation','.scratch/solver-accuracy-deferred-allocation']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':597,'protocolSourceFilesMatchLive':{'matrix-v1':616},'frozenInputsAndCopiedWeightsMatch':True,'scopeSourcesMatchLive':True,'compiledAssetsMatchParentTestedReceipts':len(assets['compiledAssets']),'oracleInstalledSourcesStillMatchWheel':len(oracle['installedSourceHashes']),'unexplainedMismatches':[],'navigation':'Fresh mutable Ctemp riverlab-defer-nav-6q14ccv_ graph copy only. Old/partial/prepathqualified graph; outcome/node/policy/checkpoint query budget1400,174found42shown. Direct current source authoritative. Historical navigation files unchanged.'}
audit_path.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.deferred-allocation-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'ordinaryPracticeCellsUngraded':64,'sourceBoundInheritedSoftwareEvidence':previous['sourceBoundInheritedSoftwareEvidence'],'operatorControls':read(root/'operator-controls-v1/artifacts/report.json'),'profileControls':read(root/'profile-controls-v2/artifacts/report.json'),'evaluationControls':read(root/'evaluation-controls-v1/artifacts/report.json'),'stateIoControls':read(root/'state-io-controls-v1/artifacts/report.json'),'quality':analysis,'lookupOnlyReplay':replay,'independentRulesCounts':rules['counts'],'summary':read(root/'summary-v1/report.json'),'trainingJobs':jobs,'retainedFailures':'Intentional allocation-red exits1 with exact source retained. Every numeric/menu/time/heap/process stop and both output readers remain in declared80profile denominator. All previous failures remain hash-verified. Initial direct quoting error in rule-derivation command failed before any file write; corrected dedicated derivation retained.','nextTicket':'.scratch/solver-accuracy-deferred-allocation/issues/01-next-accuracy-frontier.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Research stage complete, broad goal remains active and partial. Allocation/output ablations do not supply multiplayer equilibrium guarantees, newly optimized responses to changed opponents, or actual per-action re-solving validation. No prototype adopted.','boundary':analysis['boundary']}
receipt['sourceAuditsAfterFreeze']=source_audits
receipt['postProcessingOverlap']='Halfway raw analysis, typecheck-v5 and one smoke replay ran during evaluation of already-frozen nine-player checkpoints, after their training and before the next training job. Evaluation timings include postprocessing/archival and these overlaps; they are not pure-query benchmarks.'
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8')
print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical)}),flush=True)

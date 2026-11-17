"""Seal source, lineage and measured strategy scope without promoting it."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while block:=f.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-branch-sampling');target=root/'progress-receipt-v1.json';audit_path=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1'
assert not any(p.exists()for p in [target,audit_path,snapshot])
parent=Path('output/solver-accuracy-deferred-allocation/progress-receipt-v1.json');assert sha(parent)=='5e760b1c5064a9f239a94def072330bf1ee8b8f8ba60c391123f953f69c4f4de'
previous=read(parent);parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256']if isinstance(v,dict)else v;assert n not in historical or historical[n]==h;historical[n]=h
assert len(historical)==27471
resolutions=previous['preservationAudit']['historicalPathResolutions'];assert set(resolutions)=={'CONTEXT.md'}
for n,v in resolutions.items():assert historical[n]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(n))==v['liveSha256']
def check(item):
 n,h=item;p=Path(resolutions[n]['preservedAt'])if n in resolutions else Path(n);assert sha(p)==h,'Historical drift '+n
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
assert len(previous['sourceHashes'])==628
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
protocol=root/'matrix-v1';m=read(protocol/'manifest.json')
assert sha(protocol/'manifest.json')=='fcb65fd10a5c18149c892ce6941daeb03067f71118638ad6bb975d5ca6fd53a2'and len(m['sourceHashes'])==649
for n,h in m['sourceHashes'].items():assert sha(protocol/'source'/n)==h and sha(Path(n))==h,'Frozen/live source drift '+n
for n,h in m['inputs'].items():assert sha(protocol/n)==h,'Frozen input drift '+n
for n,h in m['inheritedInputProvenance'].items():assert sha(Path(n))==h,'Inherited input drift '+n
expected_red={'reproduction-v1':1,'rollback-red-v1':1,'operator-controls-v1':1,'typecheck-v2':2,'poker-controls-v1':1,'finite-adapter-controls-v1':1,'typecheck-v5':2}
for folder,code in expected_red.items():assert read(root/folder/'receipt.json')['exitCode']==code,folder
for folder in ['bootstrap-command-v1','rollback-green-v1','operator-controls-v2','poker-controls-v2','poker-controls-v3','finite-adapter-controls-v2','evaluation-controls-v1','typecheck-v1','typecheck-v3','typecheck-v4','typecheck-v6','typecheck-v7','typecheck-v8','typecheck-v9','typecheck-v10','freeze-v1','rules-export-v1','rules-replay-v1','interim-analysis-command-v1','interim-summary-command-v1','replay-smoke-finite-v1','replay-smoke-sampled-v1','stratum-clock-proof-v1','analysis-command-v1','summary-command-v1','replay-merge-command-v1']:
 assert read(root/folder/'receipt.json')['exitCode']==0,folder
for folder in ['control-source-v1','typecheck-source-v2','poker-source-v1','finite-source-v1']:
 for n,h in read(root/folder/'manifest.json').items():assert sha(root/folder/n)==h
assert sha(Path('docs/research/solver-accuracy-branch-sampling/reference-derivation.md'))=='dd8083e356583aada56d176953a7869e8aad2d11aeb9aefbcaf406eff220d394'
assert sha(Path('docs/research/solver-accuracy-branch-sampling/stratum-clock-audit.md'))=='0851af8615b9d0dc2d31a12bd5fb76fbae01b1674f93f6478b98c20faaec60c4'
assert read(root/'stratum-clock-proof-v1/artifacts/report.json')['status']=='passed'
rules=read(root/'rules-replay-v1/artifacts/report.json');assert rules['counts']=={'matched':48}
analysis=read(root/'analysis-v1/report.json');assert analysis['plannedProfiles']==156 and analysis['measuredProfiles']+len(analysis['resourceOrExecutionRows'])==156 and not analysis['pendingPhases']
rows=[];jobs=[]
for phase in m['phaseOrder']:
 report=read(root/(phase+'-results-v1')/'artifacts/report.json');assert len(report['results'])==m['phases'][phase]['outputs']and len(report['jobs'])==m['phases'][phase]['jobs'];rows.extend(report['results']);jobs.extend(report['jobs'])
 expected=0 if all(r['status']=='evaluated'for r in report['results'])and all(j['childExitCode']==0 for j in report['jobs'])else 1
 assert read(root/(phase+'-results-v1')/'receipt.json')['exitCode']==expected
assert len(rows)==156 and len(jobs)==78
assert sum(f['measuredComparisons']for f in analysis['families'].values())==sum(len(r['attacks'])for r in analysis['results'])
replay=read(root/'replay-v1/report.json');assert replay['planned']==156 and replay['measured']==analysis['measuredProfiles']and all(c['status']in ['passed','not-measured']for c in replay['checks'])
for group in range(7):assert read(root/f'replay-group-{group}-v1/receipt.json')['exitCode']==0
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
assets=read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h
oracle=read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'));install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for n,h in oracle['installedSourceHashes'].items():assert sha(Path(install['target'])/n)==h
assert Path('docs/research/solver-accuracy-branch-sampling/outcome.md').is_file()and Path('.scratch/solver-accuracy-branch-sampling/issues/01-next-accuracy-frontier.md').is_file()
# Load every required result before creating an immutable final-source packet.
control_reports={name:read(root/folder/'artifacts/report.json')for name,folder in [('operator','operator-controls-v2'),('poker','poker-controls-v3'),('finiteAdapter','finite-adapter-controls-v2'),('evaluation','evaluation-controls-v1'),('stratumClock','stratum-clock-proof-v1')]}
summary=read(root/'summary-v1/report.json')
paths={Path(n)for n in m['sourceHashes']};paths.update(p for folder in ['scripts/solver-accuracy-branch-sampling','docs/research/solver-accuracy-branch-sampling','.scratch/solver-accuracy-branch-sampling']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':628,'protocolSourceFilesMatchLive':{'matrix-v1':649},'frozenInputsAndCopiedWeightsMatch':True,'inheritedInputProvenanceMatch':True,'scopeSourcesMatchLive':True,'compiledAssetsMatchParentTestedReceipts':len(assets['compiledAssets']),'oracleInstalledSourcesStillMatchWheel':len(oracle['installedSourceHashes']),'unexplainedMismatches':[],'navigation':'Fresh mutable Ctemp riverlab-branch-nav-b8y8zrwx only. Old/partial/pre-path-qualified284node graph; external/outcome/cfr/node/state expansion, BFS244found41shown at1400tokens, saved as a dead-end for current semantics. Direct current source and controls govern; no historical graph mutated.'}
audit_path.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.branch-sampling-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'ordinaryPracticeCellsUngraded':64,'sourceBoundInheritedSoftwareEvidence':previous['sourceBoundInheritedSoftwareEvidence'],'mechanicalControls':control_reports,'quality':analysis,'lookupOnlyReplay':replay,'independentRulesCounts':rules['counts'],'summary':summary,'trainingJobs':jobs,'retainedFailures':{'expectedExitCodes':expected_red,'sourceSnapshots':['control-source-v1','typecheck-source-v2','poker-source-v1','finite-source-v1'],'explanation':'Actual parent poker gap and original external fresh-state rollback defects remain red. Qualification fixtures initially did not force capacity overflow, used an insufficient historical ticket scale, or compared unnormalized priors; those failures and typing failures are retained with source. All planned156strategy outputs, capacities, time/work aborts and process exits remain in scope. One read-only status observation had a quoting SyntaxError before writes and was replaced with a dedicated helper.'},'nextTicket':'.scratch/solver-accuracy-branch-sampling/issues/01-next-accuracy-frontier.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'postProcessingOverlap':'Interim raw audit, post-helper typecheck and replay smokes ran during already-frozen nine-player evaluation, not timed training. Tiny stratum-clock proof uses controlled toy utilities after real proposals. Evaluation wall times include these overlaps and archival/hashing; no pure-query benchmark claim.','decision':'Keep broad goal active and partial. No promotion from finite expectations, a restricted finite numerical flag or absent fixed/historical attack. Preserve every failure; fresh optimized responses and actual per-action re-solving remain required. The separately documented deterministic-stratum/linear-clock limitation is not changed in this frozen traversal matrix.','boundary':analysis['boundary']}
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical)}),flush=True)

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while chunk:=f.read(1024*1024):h.update(chunk)
 return h.hexdigest()
root=Path('output/solver-accuracy-unilateral-responses');target=root/'progress-receipt-v1.json';audit_path=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists()for p in [target,audit_path,snapshot])
parent=Path('output/solver-accuracy-variance-baselines/progress-receipt-v1.json');assert sha(parent)=='c8878d744af5b37e6980221f37d3cad1fb50e86025bf0446dfc03eae0c5ab122';previous=read(parent);parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256']if isinstance(v,dict)else v
  assert n not in historical or historical[n]==h
  historical[n]=h
assert len(historical)==23934
resolutions=previous['preservationAudit']['historicalPathResolutions'];assert set(resolutions)=={'CONTEXT.md'}
for n,v in resolutions.items():assert historical[n]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(n))==v['liveSha256']
def check(item):
 n,h=item;p=Path(resolutions[n]['preservedAt'])if n in resolutions else Path(n);assert sha(p)==h,'Historical drift '+n
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
assert len(previous['sourceHashes'])==570
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
protocol=root/'audit-v1';m=read(protocol/'manifest.json');assert sha(protocol/'manifest.json')=='6416373b2140e82eb87608156cef7bc64cfb2c2ea4ce0ab074d23c6fb28e2315'and len(m['sourceHashes'])==582
for n,h in m['sourceHashes'].items():assert sha(protocol/'source'/n)==h and sha(Path(n))==h,'Frozen/live source drift '+n
for n,h in m['inputs'].items():assert sha(protocol/n)==h,'Frozen input drift '+n
reference_path=root/'reference-audit-v1/manifest.json';assert sha(reference_path)=='6c49237c8a35ff2a183cd3005f3812625aa7af0dc9fafb7dfc44b324e86c3547'
for f in read(reference_path)['files']:assert sha(root/'reference-audit-v1'/f['file'])==f['sha256']
assert sha(Path('docs/research/solver-accuracy-unilateral-responses/reference-audit.md'))=='3de120d7b49753b0d9d3683c6d87ec6a5ab863fb13e7f9ecfca7fde4ba72a5ff'
for folder in ['red-source-v1','green-source-v1','export-source-v1']:
 for n,h in read(root/folder/'manifest.json').items():assert sha(root/folder/Path(n).name)==h,'Retained source drift '+folder
for folder in ['reproduction-v1','operator-red-v1']:assert read(root/folder/'receipt.json')['exitCode']==1
assert read(root/'typecheck-v3/receipt.json')['exitCode']==2
for folder in ['operator-green-v1','operator-green-v2','typecheck-v1','typecheck-v2','typecheck-v4','typecheck-v5','zero-own-controls-v1','profile-controls-v1','projection-controls-v1','root-diagnostics-v1','freeze-v1','replay-v1','rules-export-v1','rules-replay-v1']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
assert read(root/'multiplayer-average-v1/receipt.json')['exitCode']==0
assert read(root/'multiplayer-average-v1/artifacts/report.json')['status']=='passed'
assert sha(Path('docs/research/solver-accuracy-unilateral-responses/multiplayer-average.md'))=='a13447d9d095cc86bfedb7d2b5cd94e348a6ce67ce04bdb2c5851a5911ea6aa8'
analysis=read(root/'analysis-v1/report.json');assert analysis['plannedResponses']==26 and analysis['measuredResponses']+len(analysis['resourceOrExecutionRows'])==26
raw=[]
for phase in m['phases']:
 report=read(root/(phase+'-results-v1')/'artifacts/report.json');assert len(report['results'])==13;raw.extend(report['results']);assert read(root/(phase+'-results-v1')/'receipt.json')['exitCode']==(0 if all(r['status']=='evaluated'and r['childExitCode']==0 for r in report['results'])else 1)
assert sum(f['measuredComparisons']for f in analysis['families'].values())==analysis['measuredResponses']
replay=read(root/'replay-v1/artifacts/report.json');assert replay['planned']==26 and replay['measured']==analysis['measuredResponses'];assert all(r['status']=='passed'for r in replay['checks']if r['status']!='not-measured')
rules=read(root/'rules-replay-v1/artifacts/report.json');export=read(root/'rules-export-v1/artifacts/manifest.json');assert rules['expected']==export['exported']and rules['counts'].get('mismatch',0)==0
assert sum(rules['counts'].values())==export['exported']and export['plannedTraces']==28
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
assets=read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h
oracle=read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'));install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for n,h in oracle['installedSourceHashes'].items():assert sha(Path(install['target'])/n)==h
assert Path('docs/research/solver-accuracy-unilateral-responses/outcome.md').is_file()and Path('.scratch/solver-accuracy-unilateral-responses/issues/01-allocation-and-response-followup.md').is_file()
paths={Path(n)for n in m['sourceHashes']};paths.update(p for folder in ['scripts/solver-accuracy-unilateral-responses','docs/research/solver-accuracy-unilateral-responses','.scratch/solver-accuracy-unilateral-responses']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts);sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':570,'protocolSourceFilesMatchLive':{'audit-v1':582},'frozenInputsAndCopiedWeightsMatch':True,'referenceSourceManifestSha256':sha(reference_path),'scopeSourcesMatchLive':True,'compiledAssetsMatchParentTestedReceipts':len(assets['compiledAssets']),'oracleInstalledSourcesStillMatchWheel':len(oracle['installedSourceHashes']),'unexplainedMismatches':[],'navigation':'Fresh mutable Ctemp riverlab-response-nav-2qjfnl0q graph copy only. Old/partial/prepathqualified graph, four nodes from response/policy/outcome/returns query, budget1400. Current direct source authoritative; historical graphs/caches unchanged.'};audit_path.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.unilateral-response-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'ordinaryPracticeCellsUngraded':64,'sourceBoundInheritedSoftwareEvidence':previous['sourceBoundInheritedSoftwareEvidence'],'finiteOperatorAndResponseControls':read(root/'operator-green-v2/artifacts/report.json'),'profileEvaluationControls':read(root/'profile-controls-v1/artifacts/report.json'),'quality':analysis,'lookupOnlyReplay':replay,'independentRulesCounts':rules['counts'],'rulesExport':export,'trainingResourcePhasesRetained':[{k:r.get(k)for k in ['slot','id','target','seed','diagnostics']}for r in raw if r.get('diagnostics',{}).get('phase')=='resource-limit'],'retainedFailures':'Original v9source-bound gap replay exits1; initial all-player table adapter fails the fixed-opponent no-key-read control and is retained with its source. Green1source retained before adding the node-capacity rollback control. Qualification64-update trainings use exposed data for mechanics only, not quality selection. All target/seed resource or process exits retained.','nextTicket':'.scratch/solver-accuracy-unilateral-responses/issues/01-allocation-and-response-followup.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Conditional unilateral responses are lower-bound tests of predetermined fixed opponents. Retain all detected failures and unresolved cases; do not promote context/variance prototypes or certify broad GTO. Continue measured allocation/representation improvements and source-bound actual per-action re-solving.','boundary':analysis['boundary']};target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical)}),flush=True)

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil

def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while chunk:=f.read(1024*1024):h.update(chunk)
 return h.hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
root=Path('output/solver-accuracy-public-context');target=root/'progress-receipt-v1.json';auditPath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists()for p in [target,auditPath,snapshot])
parent=Path('output/solver-accuracy-contested-betting/progress-receipt-v1.json');assert sha(parent)=='0f9f20161746b16a36a8781cae5b982f52b00986394904aea532055cda44c9a7';previous=read(parent);parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256']if isinstance(v,dict)else v
  if n in historical:assert historical[n]==h
  historical[n]=h
assert len(historical)==18328
resolutions=previous['preservationAudit']['historicalPathResolutions'];assert set(resolutions)=={'CONTEXT.md'}
for n,v in resolutions.items():assert historical[n]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(n))==v['liveSha256']
def check(item):
 n,h=item;p=Path(resolutions[n]['preservedAt'])if n in resolutions else Path(n);assert sha(p)==h,'Historical drift '+n
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
assert len(previous['sourceHashes'])==491
protocols={}
for folder,expected,count in [('development-v1','c990e629e8703c8728d625abca3ed2649f2e7d80fa85e3c9fdb762ea0767e0b2',503),('precision-v1','b77279115f3ad9f850b8dde7f6e54dbcd2f41810c8d2d925cac5556ddce3fcb6',514)]:
 m=read(root/folder/'manifest.json');assert sha(root/folder/'manifest.json')==expected and len(m['sourceHashes'])==count
 for n,h in m['sourceHashes'].items():assert sha(root/folder/'source'/n)==h and sha(Path(n))==h,'Frozen/live source drift '+n
 for n,h in m['inputs'].items():assert sha(root/folder/n)==h,'Frozen input drift '+n
 protocols[folder]=m
assert protocols['development-v1']['pairedComparisons']==456 and protocols['precision-v1']['pairedComparisons']==152
assert sha(Path('.scratch/solver-accuracy-public-context/precision.md'))==protocols['precision-v1']['selectorSha256'];assert read(root/'selector-timing-clarification-v1.json')['correctedCount']==9
success=['mechanics-v1','mechanics-v2','typecheck-v1','typecheck-v3','typecheck-v4','typecheck-v5','protocol-freeze-v1','rules-export-v1','rules-replay-v1','development-results-v1','cache-check-v1','precision-freeze-v1','fixed-reproduction-v1','replay-v1','reference-command-v1']
for folder in success:assert read(root/folder/'receipt.json')['exitCode']==0,folder
assert read(root/'reproduction-v1/receipt.json')['exitCode']==1;assert read(root/'typecheck-v2/receipt.json')['exitCode']==2
initial=read(root/'analysis-v1/report.json');precision=read(root/'precision-analysis-v1/report.json');raw=read(root/'development-results-v1/artifacts/report.json')['results'];assert initial['measuredSlots']==18 and initial['allChildExitCodesZero']and initial['pairedComparisonsIndependentlyRecomputed']==456;assert initial['failureDemonstratedProfiles']==12 and initial['unresolvedProfiles']==6 and not initial['resourceOrExecutionRows']
assert precision['plannedProfiles']==6 and precision['measuredProfiles']+len(precision['resourceOrExecutionRows'])==6;assert precision['pairedComparisonsIndependentlyRecomputed']==sum(4*len(c['position']['stacks'])for c,r in zip(read(root/'precision-v1/cases.json'),read(root/'precision-results-v1/artifacts/report.json')['results'])if r['status']=='evaluated');assert read(root/'precision-results-v1/receipt.json')['exitCode']==(0 if not precision['resourceOrExecutionRows']else 1)
replay=read(root/'replay-v1/artifacts/report.json');assert replay['status']=='passed'and len(replay['checks'])==18;preplay=read(root/'precision-replay-v1/artifacts/report.json');assert len(preplay['checks'])==6 and sum(r['status']=='passed'for r in preplay['checks'])==precision['measuredProfiles'];assert read(root/'precision-replay-v1/receipt.json')['exitCode']==0
cache=read(root/'cache-check-v1/artifacts/report.json');assert cache['status']=='passed'and len(cache['checks'])==9;fixed=read(root/'fixed-reproduction-v1/artifacts/report.json');assert fixed['status']=='passed'and len(fixed['checks'])==2;rules=read(root/'rules-replay-v1/artifacts/report.json');assert rules['counts']=={'matched':12}
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
assets=read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h
oracle=read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'));install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for n,h in oracle['installedSourceHashes'].items():assert sha(Path(install['target'])/n)==h
reference=read(root/'reference-research-v1/manifest.json')
for n,v in reference['files'].items():assert sha(root/'reference-research-v1'/n)==v['sha256']
assert Path('docs/research/solver-accuracy-public-context/outcome.md').is_file();assert Path('.scratch/solver-accuracy-public-context/issues/01-variance-and-responses.md').is_file()
paths={Path(n)for n in previous['sourceHashes']}|{Path(n)for n in protocols['precision-v1']['sourceHashes']};paths.update(p for folder in ['scripts/solver-accuracy-public-context','docs/research/solver-accuracy-public-context','.scratch/solver-accuracy-public-context']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts);sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':491,'protocolSourceFilesMatchLive':{'development-v1':503,'precision-v1':514},'frozenInputsAndCopiedWeightsMatch':True,'scopeSourcesMatchLive':True,'compiledAssetsMatchParentTestedReceipts':True,'oracleInstalledSourcesStillMatchWheel':20,'unexplainedMismatches':[],'navigation':'Fresh mutable Ctemp navigation copy only; all historical graphs/caches retain prior hashes.'};auditPath.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.public-context-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','previousGoalTurn':'progress','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'sourceBoundInheritedSoftwareEvidence':previous['integration'],'currentMechanics':read(root/'mechanics-v2/artifacts/report.json'),'initialMatrix':initial,'independentPrecisionExtension':precision,'originalPayoffReplay':replay,'precisionPayoffReplay':preplay,'fixedCountReproduction':fixed,'evaluationCacheControls':cache,'independentRulesCounts':rules['counts'],'trainingResourcePhasesRetained':[{'slot':r['slot'],'id':r['id'],'method':r['method'],'updates':r['componentUpdates'],'computeMs':r['computeMs'],'phase':r['diagnostics']['phase']}for r in raw if r['diagnostics']['phase']=='resource-limit'],'selectorTimingCorrection':read(root/'selector-timing-clarification-v1.json'),'retainedHelperLimitations':'Typecheck-v2 failed before strategy outcomes; first diagnostic coverage analysis assumed normalized input weights and was corrected without changing profiles/payoffs. Its pre-fix line is reconstructed explicitly because the first archive command failed to execute. Original source/results/protocols remain sealed.','nextTicket':'.scratch/solver-accuracy-public-context/issues/01-variance-and-responses.md','primaryBaselineReferenceCommit':reference['fileCommit'],'priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Public-context sharing supplies useful approximate continuation coverage, but measured deviations and unresolved cases prevent adoption or broad verification. Investigate residual variance/representation error and stronger unilateral responses; retain actual repeated-re-solving obligations.','boundary':'Original canonical declared wager game, frozen profiles, fixed-menu deviation lower bounds and separate predeclared nominal families with numerical sensitivity. No exact BR, formal FP/ICM, broad GTO or repeated-resolution certificate. Every absent attack remains unresolved.'};target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical)}),flush=True)

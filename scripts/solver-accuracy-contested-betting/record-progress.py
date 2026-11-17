from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil

def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  while chunk:=f.read(1024*1024):h.update(chunk)
 return h.hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
root=Path('output/solver-accuracy-contested-betting');target=root/'progress-receipt-v1.json';auditPath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1'
assert not any(p.exists() for p in [target,auditPath,snapshot])
parent=Path('output/solver-accuracy-continuation-foundation/progress-receipt-v1.json');assert sha(parent)=='b84334925b53a91cfa05e5ed3ec73bc3348c7adfec1102bf8e5b9dd5358db891';previous=read(parent)
parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h,'Prior receipt drift '+n
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256'] if isinstance(v,dict) else v
  if n in historical:assert historical[n]==h,'Conflicting historical hash '+n
  historical[n]=h
assert len(historical)==15378
def historical_match(item):
 n,h=item
 if sha(Path(n))!=h:return n
 return None
mismatches=[]
with ThreadPoolExecutor(max_workers=4) as pool:
 for i,mismatch in enumerate(pool.map(historical_match,historical.items()),1):
  if mismatch:mismatches.append(mismatch)
  if i%2000==0:print(json.dumps({'historicalArtifactsVerified':i,'total':len(historical)}),flush=True)
assert mismatches==['CONTEXT.md'],mismatches
domain=read(root/'prechange-domain-v1/manifest.json');assert domain['sha256']==historical['CONTEXT.md'] and sha(root/'prechange-domain-v1/CONTEXT.md')==historical['CONTEXT.md']
resolutions={'CONTEXT.md':{'historicalSha256':historical['CONTEXT.md'],'preservedAt':(root/'prechange-domain-v1/CONTEXT.md').as_posix(),'liveSha256':sha(Path('CONTEXT.md')),'reason':'Live domain glossary deliberately extended for versioned contestable betting; exact old bytes archived before edits. Prior receipt originally listed this live source as an artifact.'}}
print(json.dumps({'historicalArtifactPathsUnchanged':len(historical)-1,'historicalArtifactVersionsPreserved':len(historical),'sourceVersionExceptions':resolutions,'status':'passed'}),flush=True)
pre=read(root/'prechange-v8-v1/manifest.json');assert pre['sourceHashes']==previous['sourceHashes'] and len(pre['sourceHashes'])==459
allowed={'src/practice/policy.ts','src/practice/session.ts','src/practice/shared-policy.ts','src/practice/training-support.ts','src/solver/general-position.ts','src/solver/general-solver.ts','src/solver/holdem.ts','src/solver/index.ts','tests/general-solver.test.ts','tests/practice-comparison.test.ts','tests/training-support.test.ts'};changed={}
for n,h in previous['sourceHashes'].items():
 assert sha(root/'prechange-v8-v1/source'/n)==h,'Prechange archive drift '+n
 live=sha(Path(n))
 if live!=h:changed[n]={'before':h,'after':live}
assert set(changed)==allowed,(set(changed),allowed)
domain=read(root/'prechange-domain-v1/manifest.json');assert sha(root/'prechange-domain-v1/CONTEXT.md')==domain['sha256'];assert sha(Path('CONTEXT.md'))!=domain['sha256']
protocol=read(root/'validation-v1/manifest.json');assert len(protocol['sourceHashes'])==481;assert sha(root/'validation-v1/manifest.json')=='120b91c86f0318e616d37d34367a06329ad410004310a43ea758d836d7e63082'
for n,h in protocol['sourceHashes'].items():assert sha(root/'validation-v1/source'/n)==h and sha(Path(n))==h,'Evaluated source drift '+n
for n,h in protocol['legacySourceHashes'].items():assert sha(root/'validation-v1/legacy'/n)==h
for n,h in protocol['inputs'].items():assert sha(root/'validation-v1'/n)==h
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
legacy=read(root/'legacy-check-v1/artifacts/report.json')
for r in legacy['unchangedLegacyAndEstimatorModules']:assert sha(Path(r['path']))==r['sha256']
assets=read(root/'compiled-assets-v1/manifest.json')
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h and sha(root/'compiled-assets-v1'/Path(n).relative_to('dist'))==h
success=['regression-green-v1','full-check-v2','typecheck-validation-v5','legacy-check-v1','fixed-controls-v2','qualification-v4','pokerkit-v2','compiled-workers-v1','compiled-legacy-v1','browser-qa-v1','practice-hands-v1','projection-check-v1','validation-results-v1','replay-v1','regression-diagnosis-v2']
for folder in success:assert read(root/folder/'receipt.json')['exitCode']==0,folder
expected_failures=['regression-red-v1','full-check-v1','fixed-controls-v1','qualification-v1','qualification-v2','typecheck-validation-v1','regression-diagnosis-v1']
for folder in expected_failures:assert read(root/folder/'receipt.json')['exitCode']==(2 if folder=='typecheck-validation-v1' else 1),folder
analysis=read(root/'analysis-v1/report.json');integration=read(root/'integration-summary-v1/report.json');replay=read(root/'replay-v1/artifacts/report.json');diagnosis=read(root/'regression-diagnosis-v2/artifacts/report.json')
assert analysis['completedMeasuredSlots']==68 and analysis['childExitCounts']=={'0':68};assert analysis['broadComparisonsIndependentlyRecomputed']==60 and len(analysis['broad'])==4 and not analysis['resourceOrExecutionRows'];assert all(r['worst']['failureDemonstrated'] and r['postflopUntrainedRate']==1 for r in analysis['broad']);assert len(analysis['newMeasuredGateRegressions'])==1
assert integration['status']=='passed' and len(replay['checks'])==4 and diagnosis['status']=='passed';assert read(root/'oracle-integrity-v1/report.json')['sourceFilesChecked']==20
paths={Path(n)for n in previous['sourceHashes']}|{Path(n)for n in protocol['sourceHashes']}
paths.update(p for folder in ['scripts/solver-accuracy-contested-betting','docs/research/solver-accuracy-contested-betting','.scratch/solver-accuracy-contested-betting']for p in Path(folder).rglob('*')if p.is_file() and '__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalArtifactVersionsPreserved':len(historical),'historicalPathResolutions':resolutions,'parentSourceFilesArchivedBeforeChange':459,'unchangedParentSourceFiles':459-len(changed),'intentionalChangedExistingSources':changed,'additionalDomainGlossaryChange':{'path':'CONTEXT.md','before':domain['sha256'],'after':sha(Path('CONTEXT.md'))},'protocolSha256':sha(root/'validation-v1/manifest.json'),'frozenProtocolSourceFilesMatchLive':481,'frozenLegacySourcesAndInputsMatch':True,'scopeSourcesMatchLive':True,'compiledAssetsMatchTestedReceipts':True,'unexplainedMismatches':[],'navigation':'Fresh mutable temporary graph only; every historical graph/cache artifact hash remains unchanged.'}
auditPath.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file() and '__pycache__'not in p.parts}
receipt={'schema':'riverlab.contestable-betting-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','previousGoalTurn':'progress','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':True,'newGameBettingRules':'contestable-increment-v2','untaggedHistoricalGameBettingRules':'permissive-increment-v1','defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'canonicalRuleRepairQualified':True,'strategySlots':68,'allStrategyChildExitCodesZero':True,'allFourBroadProfilesFailed':True,'newRestrictedAcceptanceV9Passes':4,'newRestrictedAcceptanceV9Planned':8,'exposedTimedGateRegressionsRetained':1,'expectedFailedAttemptsRetained':expected_failures,'integration':integration,'strategyResults':analysis,'exposedRegressionDiagnosis':diagnosis,'zeroTrainingPayoffReplays':replay,'nextTicket':'.scratch/solver-accuracy-contested-betting/issues/01-public-context-continuations.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Adopt independently qualified canonical betting guard with explicit old-tree lineage. Preserve all strategy failures and one exposed ICM gate regression; broad continuation/public-context foundation and coherent per-action re-solving accuracy remain unresolved.','boundary':'Finite gains certify only their declared canonical game. Broad attacks give nominal fixed-family profitable-deviation lower bounds with numerical sensitivity, not exact exploitability or floating-point/ICM certification. Engineering/worker/legal-hand success does not establish broad or repeated-resolution equilibrium quality.'}
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical)}),flush=True)

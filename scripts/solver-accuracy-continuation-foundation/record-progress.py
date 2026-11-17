from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-continuation-foundation');target=root/'progress-receipt-v1.json';auditPath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists() for p in [target,auditPath,snapshot]);read=lambda p:json.loads(p.read_text(encoding='utf8'))
parent=Path('output/solver-accuracy-selective-integration/progress-receipt-v1.json');previous=read(parent);parents=[parent]+[Path(p) for p in previous['preservationAudit']['priorReceiptHashes']];historical={}
for rp in parents:
 r=read(rp)
 for n,v in r['artifacts'].items():
  h=v['sha256'] if isinstance(v,dict) else v
  if n in historical:assert historical[n]==h,'Conflicting historical hash '+n
  historical[n]=h
for n,h in historical.items():assert sha(Path(n))==h,'Historical artifact drift '+n
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Maintained production/parent source drift '+n
protocol=read(root/'development-v1/manifest.json')
for n,h in protocol['sourceHashes'].items():assert sha(root/'development-v1/source'/n)==h,'Frozen source drift '+n;assert sha(Path(n))==h,'Evaluated source drift '+n
for n,h in protocol['inputs'].items():assert sha(root/'development-v1'/n)==h
assert protocol['pairedComparisons']==90
assert read(root/'reproduction-v1/receipt.json')['exitCode']==1
assert read(root/'noncontestable-red-v1/receipt.json')['exitCode']==1
assert read(root/'rules-export-v1/receipt.json')['exitCode']==1
assert read(root/'rules-replay-v1/receipt.json')['exitCode']==1
for folder in ['typecheck-v5','mechanics-v1','development-results-v1','sharing-diagnosis-v1','rules-export-v2']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
for i in range(6):assert read(root/f'replay-v1/slot-{i:03d}/receipt.json')['exitCode']==0
analysis=read(root/'analysis-v1/report.json');assert analysis['allSixProfilesHaveDemonstratedFailure'] and analysis['pairedComparisonsIndependentlyRecomputed']==90;assert analysis['rulesCrosscheck']=={'matched':12,'mismatch':4}
rows=read(root/'development-results-v1/artifacts/report.json')['results'];assert len(rows)==6 and all(r['childExitCode']==0 and r['frozenProfileVerified'] for r in rows)
paths={Path(n) for n in previous['sourceHashes']};paths.update(p for folder in ['scripts/solver-accuracy-continuation-foundation','docs/research/solver-accuracy-continuation-foundation','.scratch/solver-accuracy-continuation-foundation'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts);sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'historicalArtifactsMatchFinalState':len(historical),'parentSourceFilesUnchanged':len(previous['sourceHashes']),'protocolSha256':sha(root/'development-v1/manifest.json'),'frozenProtocolSourcesMatchLive':True,'mismatches':[],'navigation':'Only fresh temporary navigation copy queried. All historical graph/cache artifacts match prior hashes.'};auditPath.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
receipt={'schema':'riverlab.continuation-foundation-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','previousGoalTurn':'progress','productionEngine':'general-range-dcfr-v8','productionPracticeRevision':'shared-general-profile-v8','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'timedStrategyProcesses':6,'heldOutRowsPerProfile':8192,'predeclaredPairedComparisons':90,'allChildExitCodesZero':True,'allSixStrategyProfilesFailed':True,'sourceAndPayoffReplayControls':6,'independentRulesSampleCounts':analysis['rulesCrosscheck'],'canonicalRaiseRegressionReproduced':True,'strategyResults':analysis,'nextTicket':'.scratch/solver-accuracy-continuation-foundation/issues/01-noncontestable-raises.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Reject feature/frozen-prior prototypes; public-history continuation coverage and broad strategy quality remain inadequate. Qualify/version canonical no-contestable-increment betting without losing old game/save/likelihood lineage; then refresh original-game attacks.','boundary':'Nominal fixed-family profitable-deviation lower bounds under declared game/utility and IID arithmetic assumptions, with explicit numerical sensitivity and12/16independent sample-rule matches; four rule discrepancies retained. No broad GTO, unrestricted poker, whole-hand re-solving or floating-point certificate.'};target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical)}))

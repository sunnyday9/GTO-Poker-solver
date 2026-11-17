from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-selective-integration');target=root/'progress-receipt-v1.json';snapshot=root/'final-source-v1';auditpath=root/'preservation-audit-v1.json';assert not any(p.exists() for p in [target,snapshot,auditpath])
parent=Path('output/solver-accuracy-adaptive-sampling/progress-receipt-v1.json');v7=Path('output/solver-accuracy-support-correction/progress-receipt-v1.json');prior=json.loads(v7.read_text(encoding='utf8'));parents=[parent,v7]+[Path(p) for p in prior['preservationAudit']['priorReceiptHashes']];historical={}
for rp in parents:
 r=json.loads(rp.read_text(encoding='utf8'))
 for n,v in r['artifacts'].items():
  h=v['sha256'] if isinstance(v,dict) else v
  if n in historical:assert historical[n]==h,'Conflicting historical hash '+n
  historical[n]=h
for n,h in historical.items():assert sha(Path(n))==h,'Historical artifact drift '+n
pre=json.loads((root/'prechange-v7-v1/manifest.json').read_text(encoding='utf8'));changed=[]
for n,h in pre['sourceHashes'].items():
 assert sha(root/'prechange-v7-v1/source'/n)==h
 if sha(Path(n))!=h:changed.append({'path':n,'before':h,'after':sha(Path(n))})
expected={'src/solver/general-solver.ts','src/practice/session.ts','src/practice/shared-policy.ts','src/practice/training-support.ts','src/ui/GeneralSolverWorkspace.tsx','tests/general-solver.test.ts','tests/training-support.test.ts','tests/practice-comparison.test.ts'};assert {r['path'] for r in changed}==expected,changed
read=lambda n:json.loads((root/n).read_text(encoding='utf8'))
summary=read('integration-summary-v1/report.json');assert summary['status']=='passed' and summary['sourceAndCompiledAssetsUnchanged']
scopePath=Path('docs/validation/practice-candidate-scope-selective-actions-2026-11-15-v8-v1.json');scope=json.loads(scopePath.read_text(encoding='utf8'));assert sha(scopePath)==summary['scopeSha256']
for n,h in scope['policySources'].items():assert sha(Path(n))==h
frozen=read('validation-source-v1/manifest.json')
for n,h in frozen['sourceHashes'].items():assert sha(Path(n))==h
for n,h in frozen['compiledAssets'].items():assert sha(Path(n))==h
candidate=Path('output/solver-accuracy-adaptive-sampling/final-source-v1/source/scripts/solver-accuracy-adaptive-sampling/selective.ts').read_text(encoding='utf8').replace('../../src/','../').replace("from '../solver/","from './").replace("from './forecast'","from './action-work'").replace('isolated-selective-general-v1','general-range-dcfr-v8').replace('export class SelectiveSolver','export class GeneralSolver')
assert Path('src/solver/general-solver.ts').read_text(encoding='utf8')==candidate,'Production differs from exact source transposition'
assert Path('src/solver/action-work.ts').read_text(encoding='utf8')==Path('output/solver-accuracy-adaptive-sampling/final-source-v1/source/scripts/solver-accuracy-adaptive-sampling/forecast.ts').read_text(encoding='utf8').replace('../../src/solver/game','./game')
experiment=json.loads(parent.read_text(encoding='utf8'))['strategyResults'];assert experiment['stages']['acceptance']['summaries']['cold-time']=={'pairs':16,'baselinePass':1,'candidatePass':8,'improved':16,'newGateRegressions':0}
paths={Path(n) for n in pre['sourceHashes']};paths.update(Path(n) for n in frozen['sourceHashes']);paths.update(p for folder in ['scripts/solver-accuracy-selective-integration','docs/research/solver-accuracy-selective-integration','.scratch/solver-accuracy-selective-integration'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts);sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'historicalArtifactsMatchFinalState':len(historical),'prechangeSourceFilesVerified':len(pre['sourceHashes']),'intentionalChangedExistingFiles':changed,'addedProductionForecast':'src/solver/action-work.ts','newProductionRegressionTests':'tests/action-work.test.ts','unchangedEstimatorAndLegacyMethods':summary['genuineV7SaveContinuation']['unchangedLegacyMethods'],'evaluatedSourceMatchesFinal':True,'compiledAssetsMatchFinal':True,'sourceScopeSha256':sha(scopePath),'mismatches':[],'navigation':'No historical graph/cache writes; all prior artifact hashes match.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
receipt={'schema':'riverlab.selective-action-production-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v8','productionPracticeRevision':'shared-general-profile-v8','productionChanged':True,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'selectivePublicTraversalIntegrated':True,'scopeSha256':sha(scopePath),'policySourceDigest':scope['policySourceDigest'],'integration':summary,'parentExperimentStrategySlots':104,'parentExperimentFreshAcceptance':experiment['stages']['acceptance'],'newUnseenAcceptanceInIntegration':False,'decision':'Integrate the exact measured selective candidate with versioned scope and verified engineering behavior. Retain all eight fresh failures and broad postflop0/2183; broad GTO verification remains active/incomplete.','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Source and worker/save/whole-hand mechanics verified in stated controls. No broad multiplayer/ICM or repeated-resolution equilibrium certificate. All64ordinarypractice categories remain ungraded.'};target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical),'intentionalExistingChanges':len(changed)}))

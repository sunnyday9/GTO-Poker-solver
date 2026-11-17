from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-support-correction');target=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parents=[Path(p) for p in ['output/solver-accuracy-baselines/progress-receipt-v1.json','output/solver-accuracy-exact-menu/progress-receipt-v1.json','output/solver-accuracy-policy-continuations/progress-receipt-v1.json','output/solver-accuracy-continuations/selector-progress-receipt-v1.json','output/solver-accuracy-suits/progress-receipt-v1.json','output/solver-accuracy-broad-vectors/progress-receipt-v1.json','output/solver-accuracy-rules-replay/progress-receipt-v1.json','output/solver-accuracy-broad/progress-receipt-v1.json']];prior=[json.loads(p.read_text(encoding='utf8')) for p in parents];historical={};bad=[]
for r in prior:
 for name,v in r['artifacts'].items():
  digest=v['sha256'] if isinstance(v,dict) else v
  if name in historical:assert historical[name]==digest,'Conflicting historical hash '+name
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
assert not bad,bad
pre=json.loads((root/'prechange-v6-v1/manifest.json').read_text(encoding='utf8'));changed=[]
for name,digest in pre['sourceHashes'].items():
 archived=root/'prechange-v6-v1/source'/name;assert sha(archived)==digest
 p=Path(name);assert p.is_file()
 if sha(p)!=digest:changed.append({'path':name,'before':digest,'after':sha(p)})
expected={'src/solver/general-solver.ts','src/practice/shared-policy.ts','src/practice/session.ts','src/practice/training-support.ts','tests/general-solver.test.ts','tests/training-support.test.ts','tests/practice-comparison.test.ts'};assert {r['path'] for r in changed}==expected,changed
for name in ['src/solver/outcome-cfr.ts','src/solver/session-solver.ts','src/solver/browser-session.ts','src/analysis/training-checkpoint.ts']:assert sha(Path(name))==pre['sourceHashes'][name]
validation=json.loads((root/'validation-v1/manifest.json').read_text(encoding='utf8'))
for name,digest in validation['sourceHashes'].items():assert sha(Path(name))==digest,'Evaluated v7 source drift '+name
for name,digest in validation['legacySourceHashes'].items():assert sha(root/'validation-v1/legacy'/name)==digest
scopePath=Path('docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json');scope=json.loads(scopePath.read_text(encoding='utf8'))
for name,digest in scope['policySources'].items():assert sha(Path(name))==digest
assert sha(scopePath)==validation['sourceScopeSha256'];assert sha(Path(scope['previousCandidate']['path']))==scope['previousCandidate']['sha256']
read=lambda name:json.loads((root/name).read_text(encoding='utf8'))
assert read('regression-red-v1/receipt.json')['exitCode']==1
for name in ['operator-tests-v1','regression-green-v1','full-check-v1','integration-check-v1','browser-qa-v1','compiled-workers-v2','practice-hands-v1','legacy-save-check-v1']:assert read(name+'/receipt.json')['exitCode']==0
integration=read('integration-summary-v1/report.json');assert integration['status']=='passed' and integration['fiveSecondAIDecisions']==30
results=read('validation-results-v1/artifacts/report.json')['results'];assert len(results)==28 and all(r['childExitCode']==0 for r in results);analysis=read('analysis-v1/report.json');assert len(analysis['newGateRegressions'])==1
paths=set(Path(name) for name in pre['sourceHashes']);paths.update(p for folder in ['src','tests','scripts/solver-accuracy-support-correction','docs/research/solver-accuracy-support-correction','.scratch/solver-accuracy-support-correction'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts);paths.update([scopePath,Path('docs/adr/0009-positive-support-outcome-averages.md')]);sources={}
for p in sorted(paths):
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'historicalArtifactsMatchFinalState':len(historical),'prechangeSourceFilesVerified':len(pre['sourceHashes']),'intentionalChangedExistingFiles':changed,'addedProductionOperator':'src/solver/supported-outcome-cfr.ts','unchangedLegacyCore':['src/solver/outcome-cfr.ts','src/solver/session-solver.ts','src/solver/browser-session.ts','src/analysis/training-checkpoint.ts'],'evaluatedSourceMatchesFinal':True,'sourceScopeSha256':sha(scopePath),'mismatches':bad,'navigation':'Only a mutable temporary graph copy was queried; historical graph/cache files match prior artifact hashes.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
receipt={'schema':'riverlab.supported-outcome-production-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v7','productionPracticeRevision':'shared-general-profile-v7','productionChanged':True,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'learnedBaselineAdopted':False,'positiveSupportCorrectionIntegrated':True,'scopeSha256':sha(scopePath),'policySourceDigest':scope['policySourceDigest'],'redRegressionReproduced':True,'integration':integration,'fixed256UpdateControls':len(read('integration-check-v1/artifacts/report.json')['results']),'strategySlots':28,'strategyResults':analysis,'decision':'Integrate the demonstrated own-average support repair with versioned ungraded scope and preserved historical methods. Retain finite failures and new ICM regression; broad algorithm verification and continuation/whole-hand strategy quality remain incomplete.','priorReceiptSha256':sha(parents[0]),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Current shared estimator/integration verified in stated tests; no broad GTO certificate. Fresh finite acceptance3/8passes with one new regression, all broad postflop probes untrained, and all64ordinarypractice categories ungraded. Historical source/results unchanged; live v6files intentionally superseded by version7 and archived before edits.'};target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical),'intentionalExistingChanges':len(changed)}))

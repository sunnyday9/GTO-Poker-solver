from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-baselines');target=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parents=[Path(p) for p in ['output/solver-accuracy-exact-menu/progress-receipt-v1.json','output/solver-accuracy-policy-continuations/progress-receipt-v1.json','output/solver-accuracy-continuations/selector-progress-receipt-v1.json','output/solver-accuracy-suits/progress-receipt-v1.json','output/solver-accuracy-broad-vectors/progress-receipt-v1.json','output/solver-accuracy-rules-replay/progress-receipt-v1.json','output/solver-accuracy-broad/progress-receipt-v1.json']];prior=[json.loads(p.read_text()) for p in parents];historical={};sourceChecks={};bad=[]
for p,r in zip(parents,prior):
 sources=r.get('sourceHashes',r.get('frozenSourceHashes',{}));sourceChecks[p.as_posix()]=len(sources)
 if p!=parents[-1]:
  for name,digest in sources.items():
   file=Path(name)
   if not file.is_file() or sha(file)!=digest:bad.append(name)
 for name,v in r['artifacts'].items():
  digest=v['sha256'] if isinstance(v,dict) else v
  if name in historical:assert historical[name]==digest,'Conflicting historical hash '+name
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
assert not bad,bad
read=lambda name:json.loads((root/name/'artifacts/report.json').read_text())
checks={name:read(name)['status'] for name in ['operator-check-v2','profile-check-v1','positive-check-v1']};assert all(v=='passed' for v in checks.values())
support=read('support-diagnosis-v2');assert support['status']=='reproduced' and support['results'][0]['averageError']==.7 and support['results'][1]['averageError']<1e-12
baseline=read('development-results-v1')['results'];positive=read('positive-results-v1')['results'];assert len(baseline)==30 and len(positive)==16 and all(r['childExitCode']==0 for r in baseline+positive)
assert json.loads((root/'typecheck-v5/receipt.json').read_text())['exitCode']==0
manifests=[json.loads((root/name/'manifest.json').read_text()) for name in ['development-v1','positive-development-v1']]
for manifest in manifests:
 for name,digest in manifest['sourceHashes'].items():assert sha(Path(name))==digest,'Evaluated source drift '+name
paths=set(Path(name) for name in prior[0]['sourceHashes']);paths.update(p for folder in ['scripts/solver-accuracy-baselines','docs/research/solver-accuracy-baselines','.scratch/solver-accuracy-baselines'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts);sources={}
for p in sorted(paths):
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'priorLiveSourceChecks':sourceChecks,'oldestBroadSourceExcludedFromLiveCheck':True,'historicalArtifactsMatchFinalState':len(historical),'mismatches':bad,'navigation':'Only a fresh mutable temporary graph copy was queried; archived graph/cache hashes remain unchanged.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts};analysis=json.loads((root/'analysis-v1/report.json').read_text());operator=read('operator-check-v2')
receipt={'schema':'riverlab.baseline-and-support-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'learnedBaselineAdopted':False,'positiveCorrectionAdopted':False,'checks':checks,'prototypeTypecheckExitCode':0,'operatorControls':24,'operatorMaximumMeanError':max(r['maxError'] for r in operator['results']),'productionExternalBitwiseUpdates':32,'samplerControls':7,'finiteChanceControls':6,'profileControls':18,'productionDispatchControls':11,'supportDiagnosis':support,'baselineDevelopmentSlots':30,'positiveDevelopmentSlots':16,'results':analysis,'decision':'Reject learned baseline adoption. Retain positive-support own-averaging repair candidate separately; production integration/lineage, worker/save regressions and scope-matching acceptance remain pending. Broad downstream coverage remains unverified.','priorReceiptSha256':sha(parents[0]),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Finite operator correctness and actual production-path diagnostic only. Broad execution/probe coverage is ungraded,65support chip cases still fail, and worker/whole-hand/global-continuation verification is incomplete. All64ordinarypractice categories remain ungraded.'};target.write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sourceFiles':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical)}))

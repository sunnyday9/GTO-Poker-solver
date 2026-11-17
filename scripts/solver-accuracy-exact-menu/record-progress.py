from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-exact-menu');target=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parents=[Path(p) for p in ['output/solver-accuracy-policy-continuations/progress-receipt-v1.json','output/solver-accuracy-continuations/selector-progress-receipt-v1.json','output/solver-accuracy-suits/progress-receipt-v1.json','output/solver-accuracy-broad-vectors/progress-receipt-v1.json','output/solver-accuracy-rules-replay/progress-receipt-v1.json','output/solver-accuracy-broad/progress-receipt-v1.json']];prior=[json.loads(p.read_text()) for p in parents];historical={};sourceChecks={};bad=[]
for p,r in zip(parents,prior):
 sources=r.get('sourceHashes',r.get('frozenSourceHashes',{}));sourceChecks[p.as_posix()]=len(sources)
 # The oldest broad stage binds an earlier candidate, not current v6.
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
checks=read('exact-check-v2');fixed=read('development-results-v1');feedback=read('feedback-results-v1');analysis=json.loads((root/'analysis-v1/report.json').read_text())
assert checks['status']=='passed' and len(checks['results'])==40 and checks['abortAndResourceControls']==7
assert len(fixed['results'])==24 and len(feedback['results'])==4 and all(r['childExitCode']==0 for r in fixed['results']+feedback['results'])
assert analysis['allContinuationCandidatesFail']
assert json.loads((root/'typecheck-v4/receipt.json').read_text())['exitCode']==0
assert json.loads((root/'typecheck-v2/receipt.json').read_text())['exitCode']==2
protocol=json.loads((root/'development-v1/manifest.json').read_text());feedbackProtocol=json.loads((root/'feedback-development-v1/manifest.json').read_text())
for manifest in [protocol,feedbackProtocol]:
 for name,digest in manifest['sourceHashes'].items():assert sha(Path(name))==digest,'Evaluated source drift '+name
paths=set(Path(name) for name in protocol['sourceHashes'])
paths.update(p for folder in ['scripts/solver-accuracy-exact-menu','docs/research/solver-accuracy-exact-menu','.scratch/solver-accuracy-exact-menu'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
sources={}
for p in sorted(paths):
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'priorLiveSourceChecks':sourceChecks,'oldestBroadSourceExcludedFromLiveCheck':True,'historicalArtifactsMatchFinalState':len(historical),'mismatches':bad,'navigation':'Only a fresh task-owned temporary graph copy was queried. Historical graph/cache hashes match their receipts.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
receipt={'schema':'riverlab.exact-menu-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'prototypeAdopted':False,'operatorControls':{'status':checks['status'],'controls':40,'frozenUpdates':80,'maxRegretError':checks['maxRegretError'],'maxSumError':checks['maxSumError'],'maxBehaviorError':checks['maxBehaviorError'],'abortAndResourceControls':7},'prototypeTypecheckExitCode':0,'fixedLibrarySlots':24,'feedbackSlots':4,'results':analysis,'decision':'Retain exact operator as a finite diagnostic; reject fixed and feedback continuation candidates for adoption. Missing-policy gaps remain despite lower within-library gains. Broad goal remains active.','priorReceiptSha256':sha(parents[0]),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Exposed finite river development only. No useful broad blueprint, multiplayer/ICM Nash theorem, actual worker integration or coherent whole-hand verification. All64ordinarypractice categories remain ungraded.'}
target.write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sourceFiles':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical)}))

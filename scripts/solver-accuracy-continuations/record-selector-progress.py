from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-continuations');target=root/'selector-progress-receipt-v1.json';auditpath=root/'selector-preservation-audit-v1.json';snapshot=root/'final-selector-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parents=[Path('output/solver-accuracy-suits/progress-receipt-v1.json'),Path('output/solver-accuracy-broad-vectors/progress-receipt-v1.json'),Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json'),Path('output/solver-accuracy-broad/progress-receipt-v1.json')];priors=[json.loads(p.read_text()) for p in parents];bad=[];sourceChecks={}
for path,prior in zip(parents[:3],priors[:3]):
 sources=prior.get('sourceHashes',prior.get('frozenSourceHashes',{}));sourceChecks[path.as_posix()]=len(sources)
 for name,digest in sources.items():
  p=Path(name)
  if not p.is_file() or sha(p)!=digest:bad.append(name)
historical={}
for prior in priors:
 for name,v in prior['artifacts'].items():
  digest=v['sha256'] if isinstance(v,dict) else v
  if name in historical and historical[name]!=digest:raise RuntimeError('Conflicting old artifact '+name)
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
entry=json.loads((root/'research-entry-v1/manifest.json').read_text())
for name,r in entry['snapshotHashes'].items():
 p=Path(name)
 if not p.is_file() or sha(p)!=r['sha256']:bad.append(name)
assert not bad,bad
read=lambda folder:json.loads((root/folder/'artifacts/report.json').read_text())
checks={folder:read(folder)['status'] for folder in ['icm-boundary-check-v2','selector-check-v1','selector-expanded-check-v1','selector-operator-check-v1']};assert all(v=='passed' for v in checks.values());assert json.loads((root/'selector-typecheck-v3/receipt.json').read_text())['exitCode']==0
proof=read('selector-expanded-check-v1');assert len(proof['results'])==36 and len(proof['incompleteLibraryControls'])==6
learning=read('selector-learning-results-v1');assert len(learning['results'])==10 and all(r['childExitCode']==0 for r in learning['results']);assert all(r['grade'] for r in learning['results'] if r['method']!='singleton0');assert all(not r['grade'] for r in learning['results'] if r['method']=='singleton0')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for folder in ['scripts/solver-accuracy-continuations','docs/research/solver-accuracy-continuations','.scratch/solver-accuracy-continuations'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path('package.json'),Path('package-lock.json')];sources={}
for p in paths:
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
recovery=json.loads((root/'navigation-stamp-recovery-v1/receipt.json').read_text());assert recovery['status']=='restored-exact-original-bytes' and recovery['restoredSha256']==recovery['recordedSha256']
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'priorLiveSourceChecks':sourceChecks,'historicalArtifactsMatchFinalState':len(historical),'researchEntrySnapshotsUnchanged':len(entry['snapshotHashes']),'restoredNavigationMetadata':recovery,'mismatches':bad};auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
summary=[{'id':r['id'],'method':r['method'],'phase':r['diagnostics']['phase'],'updates':r['diagnostics']['updates'],'informationSets':r['diagnostics']['informationSets'],'workingCacheNodes':r['diagnostics']['workingCacheNodes'],'maximumOriginalGameGainFraction':max(r['original']['gains'])/r['scale'],'internalGains':r['internal']['gains'],'originalGameGains':r['original']['gains'],'grade':r['grade'],'valueError':r['valueError'],'gainError':r['gainError']} for r in learning['results']]
report={'schema':'riverlab.private-continuation-selector-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'prototypeAdopted':False,'checks':checks,'prototypeTypecheckExitCode':0,'completeRepresentationControls':36,'incompleteLibraryControls':6,'maximumValueAndBrError':max(max(r['maxValueError'],r['maxBrError']) for r in proof['results']),'naiveLiftMutation':proof['naiveLiftMutation'],'visibleChoiceMutation':proof['visibleChoiceMutation'],'finiteLearningSlots':10,'finiteLearningSummary':summary,'originalGameGradeRequired':True,'exposedCompleteLearningPasses':9,'intentionalRestrictedLibraryFailures':1,'decision':'Retain exact finite oracle and hidden selector, no production adoption. Next extend to explicitly scoped small stochastic/fixed-sampled complete policy libraries; original-game deviations remain mandatory.','priorReceiptSha256':sha(parents[0]),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Complete tiny river representation and operator checks, plus exposed finite learning only. No broad preflop/all-street or multiplayer equilibrium certificate, global blueprint, actual compiled-worker or coherent whole-hand re-solving verification. Earlier failures and64ungraded practice categories remain open.'}
target.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'audit':audit}))

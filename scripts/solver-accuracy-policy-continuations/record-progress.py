from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-policy-continuations');target=root/'progress-receipt-v1.json';auditpath=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1';assert not any(p.exists() for p in [target,auditpath,snapshot])
parents=[Path('output/solver-accuracy-continuations/selector-progress-receipt-v1.json'),Path('output/solver-accuracy-suits/progress-receipt-v1.json'),Path('output/solver-accuracy-broad-vectors/progress-receipt-v1.json'),Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json'),Path('output/solver-accuracy-broad/progress-receipt-v1.json')];priors=[json.loads(p.read_text()) for p in parents];bad=[];sourceChecks={}
for p,r in zip(parents[:4],priors[:4]):
 sources=r.get('sourceHashes',r.get('frozenSourceHashes',{}));sourceChecks[p.as_posix()]=len(sources)
 for name,digest in sources.items():
  file=Path(name)
  if not file.is_file() or sha(file)!=digest:bad.append(name)
historical={}
for r in priors:
 for name,v in r['artifacts'].items():
  digest=v['sha256'] if isinstance(v,dict) else v
  if name in historical and historical[name]!=digest:raise RuntimeError('Conflicting old artifact '+name)
  historical[name]=digest
for name,digest in historical.items():
 p=Path(name)
 if not p.is_file() or sha(p)!=digest:bad.append(name)
assert not bad,bad
oracleManifest=json.loads((root/'oracle-development-v1/manifest.json').read_text());core=['policies.ts','continuation.ts','profile.ts','public-cache.ts','witness-family.ts','response-reference.ts']
for name in core:
 p=Path('scripts/solver-accuracy-policy-continuations')/name;assert sha(p)==oracleManifest['sourceHashes'][p.as_posix()],'Oracle core source drift '+name
read=lambda folder:json.loads((root/folder/'artifacts/report.json').read_text())
checks={folder:read(folder)['status'] for folder in ['policy-check-v1','street-check-v2','root-street-check-v2','width-one-check-v2','profile-check-v1','witness-check-v1','default-interface-check-v1','restricted-check-v2','oracle-replay-v1']};assert all(v=='passed' for v in checks.values());assert json.loads((root/'typecheck-v6/receipt.json').read_text())['exitCode']==0
dev=read('development-results-v1');oracle=read('oracle-results-v1');replay=read('oracle-replay-v1');assert len(dev['results'])==16 and len(oracle['results'])==6 and len(replay['results'])==6;assert all(r['childExitCode']==0 for r in dev['results']+oracle['results']);assert all(r['trainingUpdatesDuringReplay']==0 for r in replay['results'])
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for folder in ['scripts/solver-accuracy-policy-continuations','docs/research/solver-accuracy-policy-continuations','.scratch/solver-accuracy-policy-continuations'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path('package.json'),Path('package-lock.json')];sources={}
for p in paths:
 dst=snapshot/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in parents},'priorLiveSourceChecks':sourceChecks,'historicalArtifactsMatchFinalState':len(historical),'oracleCoreFilesMatchEvaluatedSnapshot':core,'mismatches':bad,'navigation':'Queries used only a writable task-owned temporary graph copy; archived cache files match prior checksums.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
devsummary=[{'id':r['id'],'method':r['method'],'status':r['status'],'grade':r['grade'],'maximumGainFraction':max(r['evaluation']['gains'])/r['scale'] if 'evaluation'in r else None,'updates':r.get('diagnostics',{}).get('updates'),'informationSets':r.get('diagnostics',{}).get('informationSets'),'rootCovered':r.get('diagnostics',{}).get('rootCovered')} for r in dev['results']]
oraclesummary=[{'id':r['id'],'method':r['method'],'grade':r['grade'],'maximumGainFraction':max(r['evaluation']['gains'])/r['scale'],'roundGainFractions':[max(v['evaluation']['gains'])/v['scale'] for v in r.get('rounds',[])],'trainingMs':r.get('totalTrainingMs',r.get('trainingMs')),'elapsedMs':r['elapsedMs']} for r in oracle['results']]
report={'schema':'riverlab.compact-policy-continuation-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v6','productionPracticeRevision':'shared-general-profile-v6','productionChanged':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'prototypeAdopted':False,'checks':checks,'prototypeTypecheckExitCode':0,'riverPolicyRepresentationControls':len(read('policy-check-v1')['results']),'exhaustiveRolloutMenuControls':len(read('policy-check-v1')['rolloutResults']),'crossStreetRepresentationControls':len(read('street-check-v2')['results'])+len(read('root-street-check-v2')['results']),'fiveSecondDevelopment':devsummary,'responseExpansionDevelopment':oraclesummary,'savedProfileReplay':replay['results'],'decision':'Reject diagnostic and final3round expanded libraries for adoption. Both missing-continuation and within-library optimization residuals are measured; next finite experiment removes sampling variance without dropping original-game BR or full broad requirements.','priorReceiptSha256':sha(parents[0]),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Mechanics/representation/rollout/operator checks are scoped; broad execution is ungraded. Every compact river candidate fails original-game quality gates in the5scomparison; both final3round expanded profiles fail. No global blueprint, multiplayer/ICM Nash, actual compiled-worker or coherent whole-hand verification. All64ordinarypractice categories remain ungraded.'}
target.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'audit':audit}))

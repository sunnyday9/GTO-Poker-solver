from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-adaptive-sampling');target=root/'progress-receipt-v1.json';snapshot=root/'final-source-v1';auditpath=root/'preservation-audit-v1.json';assert not any(p.exists() for p in [target,snapshot,auditpath])
parent=Path('output/solver-accuracy-support-correction/progress-receipt-v1.json');p=json.loads(parent.read_text());historical={}
receipts=[parent]+[Path(n) for n in p['preservationAudit']['priorReceiptHashes']]
for rp in receipts:
 r=json.loads(rp.read_text())
 for n,v in r['artifacts'].items():
  h=v['sha256'] if isinstance(v,dict) else v
  if n in historical:assert historical[n]==h
  historical[n]=h
for n,h in historical.items():assert sha(Path(n))==h,'Historical artifact drift '+n
for n,h in p['sourceHashes'].items():assert sha(Path(n))==h,'Production/source drift before integration '+n
protocols={}
for folder in ['development-v1','selective-development-v1','acceptance-v1']:
 mpath=root/folder/'manifest.json';m=json.loads(mpath.read_text());protocols[folder]=sha(mpath)
 for n,h in m['sourceHashes'].items():assert sha(root/folder/'source'/n)==h
 assert sha(root/folder/'cases.json')==m['casesSha256'];assert sha(root/folder/'probes.json')==m['probesSha256']
launch=json.loads((root/'acceptance-v1/launch-manifest-v1.json').read_text());assert sha(root/'acceptance-v1/manifest.json')==launch['protocolSha256'];assert sha(Path(launch['frozenDriver']))==launch['driverSha256'];assert sha(Path(launch['driverSource']))==launch['driverSha256']
read=lambda n:json.loads((root/n).read_text())
for folder in ['check-v2','selective-check-v1','variance-check-v1']:assert read(folder+'/artifacts/report.json')['status']=='passed'
assert read('typecheck-v7/receipt.json')['exitCode']==0
analysis=read('analysis-v1/report.json');assert analysis['timedProcesses']==104 and analysis['allChildExitCodesZero'];assert analysis['stages']['acceptance']['summaries']['cold-time']['candidatePass']==8
paths=set(Path(n) for n in p['sourceHashes']);paths.update(x for folder in ['scripts/solver-accuracy-adaptive-sampling','docs/research/solver-accuracy-adaptive-sampling','.scratch/solver-accuracy-adaptive-sampling'] for x in Path(folder).rglob('*') if x.is_file() and '__pycache__' not in x.parts);sources={}
for f in sorted(paths):
 dst=snapshot/'source'/f;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,dst);sources[f.as_posix()]=sha(dst)
audit={'status':'passed','historicalArtifacts':len(historical),'parentSourceFilesUnchanged':len(p['sourceHashes']),'parentReceiptSha256':sha(parent),'protocols':protocols,'acceptanceLaunchManifestSha256':sha(root/'acceptance-v1/launch-manifest-v1.json'),'mismatches':[],'navigation':'Historical graph and cache artifacts unchanged; only temporary navigation workspace used.'};auditpath.write_text(json.dumps(audit,indent=2)+'\n')
artifacts={f.as_posix():{'sha256':sha(f),'bytes':f.stat().st_size} for f in sorted(root.rglob('*')) if f.is_file() and '__pycache__' not in f.parts}
receipt={'schema':'riverlab.selective-sampling-experiment-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v7','productionPracticeRevision':'shared-general-profile-v7','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'strategySlots':104,'strategyResults':analysis,'priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Selective prototype improves16/16 fresh finite comparisons but only8/16pass; eight failures and broad postflop0/2183 remain. Production integration and broad strategy verification incomplete.'};target.write_text(json.dumps(receipt,indent=2)+'\n');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalArtifacts':len(historical)}))

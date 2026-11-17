"""Seal completed quality/replays without turning limited gates into success."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-direct-response');target=root/'progress-receipt-v1.json';snapshot=root/'final-source-v1';assert not target.exists() and not snapshot.exists()
protocol=root/'quality-protocol-v1';assert sha(protocol/'manifest.json')=='666afb42906acd08a7bb37c9b8293becc2d4b6450b151eee7325276372e7c104';m=read(protocol/'manifest.json')
parent=Path('output/solver-accuracy-policy-population/mechanics-packet-v1/manifest.json');assert sha(parent)==m['parentMechanicsSha256'];pm=read(parent)
historical={}
for rp,h in pm['preservationAudit']['priorReceiptHashes'].items():
 assert sha(Path(rp))==h
 for name,v in read(Path(rp))['artifacts'].items():
  digest=v['sha256']if isinstance(v,dict)else v;assert name not in historical or historical[name]==digest;historical[name]=digest
assert len(historical)==35195
for name,v in m['parentOutputArtifacts'].items():assert name not in historical;historical[name]=v['sha256']
assert len(historical)==m['nextHistoricalUnionExpected']==36105
resolutions=pm['preservationAudit']['historicalPathResolutions']
for name,v in resolutions.items():assert historical[name]==v['historicalSha256'] and sha(Path(v['preservedAt']))==v['historicalSha256'] and sha(Path(name))==v['liveSha256']
def check(item):
 name,h=item;path=Path(resolutions[name]['preservedAt'])if name in resolutions else Path(name);assert sha(path)==h,'Historical artifact drift '+name
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
for name,h in m['sourceHashes'].items():assert sha(Path(name))==h and sha(protocol/'source'/name)==h,'Frozen source drift '+name
for name,h in m['inputs'].items():assert sha(protocol/name)==h
assert len(m['sourceHashes'])==774
required=['freeze-command-v1','frozen-controls-v1','runner-controls-v1','runner-controls-v2','actual-controls-v1','actual-controls-v2','commit-green-v2','replay-input-green-v2','typecheck-v1','typecheck-v2','typecheck-v3','typecheck-v4','input-authoring-command-v1','interim-analysis-v1','analysis-command-v1']+[f'group-{g}-v1'for g in range(6)]+[f'replay-group-{g}-v1'for g in range(6)]
for folder in required:assert read(root/folder/'receipt.json')['exitCode']==0,folder
for folder in ['commit-red-v1','replay-input-red-v1']:assert read(root/folder/'receipt.json')['exitCode']==1
analysis=read(root/'analysis-command-v1/artifacts/report.json');assert analysis['terminalJobs']==analysis['plannedJobs']==60 and not analysis['pendingGroups'] and len(analysis['rows'])==60
assert analysis['replayStatusCounts']=={'passed':54,'not-measured':6}
candidates=[r for r in analysis['rows']if r['method']=='population'];baselines=[r for r in analysis['rows']if r['method']=='actual-v9']
assert len(candidates)==32 and not any(r['numericalGate']or r['budgetQualified']for r in candidates)and sum(r.get('failureDemonstrated',False)for r in candidates)==26
assert len(baselines)==28 and sum(r['numericalGate']for r in baselines)==19 and sum(r['failureDemonstrated']for r in baselines)==9
assert Counter(r['status']for r in candidates)=={'deadline':14,'expansion-limit':15,'resource-limit':3}
for g in range(6):
 group=read(root/f'group-{g}-v1/artifacts/report.json');assert group['planned']==group['terminal']==10 and all(r['exitCode']==0 for r in group['records'])
 replay=read(root/f'replay-group-{g}-v1/artifacts/report.json');assert len(replay['records'])==10 and all(r['status']in ['passed','not-measured']for r in replay['records'])
assert sha(Path('scripts/solver-accuracy-direct-response/analyze.py'))=='e81c81ceda0eb9a2968dd153201ec91f43e6f3278441c1bc929f68acc74846f7'
assert sha(Path('scripts/solver-accuracy-direct-response/replay-driver.py'))=='3d379b9f29f3114ad6a68dd25293d90d3783eed45c191a4360aa716f25164884'
for name in ['outcome.md','measurement-audit-v1.md','postprocess-audit-v2.md','final-measurement-audit-v1.md']:assert Path('docs/research/solver-accuracy-direct-response',name).is_file()
paths={Path(p)for p in m['sourceHashes']}
for folder in ['scripts/solver-accuracy-direct-response','docs/research/solver-accuracy-direct-response','.scratch/solver-accuracy-direct-response']:
 paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.direct-response-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','goalComplete':False,'goalControllerStatusAtRecording':'active','broadAccuracyStatus':'partial','productionChanged':False,'prototypeAdopted':False,'productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','defaultMilliseconds':5000,'ordinaryPracticeCellsUngraded':64,'priorMechanicsSha256':sha(parent),'qualityProtocolSha256':sha(protocol/'manifest.json'),'sourceHashes':sources,'artifacts':artifacts,'quality':analysis,'preservationAudit':{'status':'passed','priorReceiptHashes':{**pm['preservationAudit']['priorReceiptHashes'],parent.as_posix():sha(parent)},'historicalArtifactVersionsPreserved':len(historical),'historicalPathResolutions':resolutions,'protocolSourcesUnchanged':774,'unexplainedMismatches':[]},'retainedFailures':{'commit-red-v1':1,'replay-input-red-v1':1,'candidateFailures':26,'candidateNoSelectedProfile':6,'candidateDeadlineStops':14,'candidateExpansionStops':15,'candidateCapacityStops':3,'baselineFiniteFailures':9},'nextTicket':'.scratch/solver-accuracy-direct-response/issues/02-next-frontier.md','ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'Reject this bounded population candidate. Keep production unchanged and broad goal active. Finish direct diagnosis of actual-v9 failed profiles and scaling/complete-policy response coverage; do not relabel finite numerical gates or more iterations as broad GTO proof.','boundary':analysis['boundary']}
receipt['preservationAudit']['additionalHistoricalArtifacts']={p:v for p,v in m['parentOutputArtifacts'].items()if p not in pm['artifacts']}
assert len(receipt['preservationAudit']['additionalHistoricalArtifacts'])==757
receipt['preservationAudit']['lineageBoundary']='The parent mechanics packet lists153earlier artifacts but cannot list its own753source copies,manifest,and3seal command files. These757extra preserved paths are explicitly carried in additionalHistoricalArtifacts; include them when reconstructing the next historical union.'
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical),'candidateAccepted':False}),flush=True)

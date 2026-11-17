"""Preserve the completed diagnosis and its unresolved broad accuracy scope."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
import datetime,hashlib,json,shutil
from postprocess import read,verify_protocol
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-dense-worlds');protocol=root/'protocol-v1';target=root/'progress-receipt-v1.json';snapshot=root/'final-source-v1';assert not target.exists()and not snapshot.exists()
assert all((root/f'group-{g}-v1/receipt.json').is_file()and(root/f'replay-batch-{g}-v1/receipt.json').is_file()for g in range(7)),'Finish all timed work and replay groups before historical hashing'
assert(root/'analysis-command-v1/receipt.json').is_file(),'Finish final analysis before historical hashing'
m=verify_protocol(protocol)
parent=Path('output/solver-accuracy-direct-response/progress-receipt-v1.json');assert sha(parent)==m['parentReceiptSha256'];pm=read(parent);historical={}
def merge(name,value):
 digest=value['sha256']if isinstance(value,dict)else value
 assert name not in historical or historical[name]==digest,'Conflicting historical version '+name
 historical[name]=digest
for rp,h in pm['preservationAudit']['priorReceiptHashes'].items():
 assert sha(Path(rp))==h
 for name,v in read(Path(rp))['artifacts'].items():merge(name,v)
for name,v in pm['preservationAudit']['additionalHistoricalArtifacts'].items():merge(name,v)
assert len(historical)==36105
for name,v in m['parentOutputArtifacts'].items():merge(name,v)
assert len(historical)==m['nextHistoricalUnionExpected']==38927
resolutions=pm['preservationAudit']['historicalPathResolutions']
for name,v in resolutions.items():assert historical[name]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(name))==v['liveSha256']
def check(item):
 name,h=item;p=Path(resolutions[name]['preservedAt'])if name in resolutions else Path(name);assert sha(p)==h,'Historical drift '+name
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%4000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
assert len(m['sourceHashes'])==811
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h
for folder in ['postprocess-controls-v1','analysis-command-v1']:
 assert read(root/folder/'receipt.json')['exitCode']==0
analysis=read(root/'analysis-command-v1/artifacts/report.json');assert analysis['terminalJobs']==analysis['plannedJobs']==56 and not analysis['pendingGroups']and len(analysis['rows'])==56
assert sum(analysis['replayCounts'].values())==56 and 'pending'not in analysis['replayCounts']
for g in range(7):
 group=read(root/f'group-{g}-v1/artifacts/report.json');assert group['planned']==group['terminal']==8
 replay=read(root/f'replay-batch-{g}-v1/artifacts/report.json');assert replay['planned']==len(replay['records'])==8
for name in ['outcome.md','postprocess-audit-v1.md','final-measurement-audit-v1.md']:assert Path('docs/research/solver-accuracy-dense-worlds',name).is_file()
assert Path('.scratch/solver-accuracy-dense-worlds/issues/01-next-frontier.md').is_file()
paths={Path(p)for p in m['sourceHashes']}
for folder in ['scripts/solver-accuracy-dense-worlds','docs/research/solver-accuracy-dense-worlds','.scratch/solver-accuracy-dense-worlds']:
 paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
carry={**pm['preservationAudit']['additionalHistoricalArtifacts'],**{p:v for p,v in m['parentOutputArtifacts'].items()if p not in pm['artifacts']}};assert len(carry)==761
receipt={'schema':'riverlab.dense-world-diagnosis-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'goalComplete':False,'goalControllerStatusAtRecording':'active','broadAccuracyStatus':'partial','productionChanged':False,'prototypeAdopted':False,'productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','defaultMilliseconds':5000,'ordinaryPracticeCellsUngraded':64,'protocolSha256':sha(protocol/'manifest.json'),'parentReceiptSha256':sha(parent),'sourceHashes':sources,'artifacts':artifacts,'quality':analysis,'preservationAudit':{'status':'passed','priorReceiptHashes':{**pm['preservationAudit']['priorReceiptHashes'],parent.as_posix():sha(parent)},'historicalArtifactVersionsPreserved':len(historical),'historicalPathResolutions':resolutions,'protocolSourcesUnchanged':811,'additionalHistoricalArtifacts':carry,'lineageBoundary':'Carry all761 extra paths:757 earlier mechanics-packet paths plus4 direct-response receipt/seal files not listed by their own receipt. Future union reconstruction must include this field.','unexplainedMismatches':[]},'nextTicket':'.scratch/solver-accuracy-dense-worlds/issues/01-next-frontier.md','ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'decision':'No production adoption. Finite exposed trajectories and complete final-table replays remain diagnostic; retain every failure and timing/resource limit. Continue the broad goal with independent original-game evidence and fresh frozen acceptance.','boundary':analysis['boundary']}
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical),'broadGoalComplete':False}),flush=True)

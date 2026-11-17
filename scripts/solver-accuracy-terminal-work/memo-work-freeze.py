"""Freeze all four treatments and orders before timing outcomes."""
from pathlib import Path
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-terminal-work');target=root/'memo-work-protocol-v1';assert not target.exists();parent=root/'profile-protocol-v1';pm=read(parent/'manifest.json');assert sha(parent/'manifest.json')=='10d6216eca7067af6e6f03fd0f44a88db972259423f7ea9b16e0ddc59ef11f4d'
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h and sha(parent/'source'/name)==h
for name,h in pm['inputs'].items():assert sha(parent/name)==h
for name,v in pm['parentOutputArtifacts'].items():assert sha(Path(name))==v['sha256']
for folder in ['profile-command-v1','analysis-command-v1','memo-controls-v2','memo-controls-v3','memo-scope-controls-v1','memo-typecheck-v3','memo-typecheck-v4','memo-typecheck-v5']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
assert read(root/'memo-controls-v1/receipt.json')['exitCode']==1 and read(root/'memo-typecheck-v2/receipt.json')['exitCode']==2
assert read(root/'analysis-command-v1/artifacts/report.json')['measuredPairs']==14
for folder,count in [('memo-controls-v2',48),('memo-controls-v3',84)]:
 r=read(root/folder/'artifacts/report.json');assert r['status']=='passed'and len(r['records'])==count
 for name,h in r['sourceHashes'].items():assert sha(Path(name))==h
r=read(root/'memo-scope-controls-v1/artifacts/report.json');assert r['status']=='passed'and r['planned']==r['terminal']==64
for name,h in r['sourceHashes'].items():assert sha(Path(name))==h
audit=Path('docs/research/solver-accuracy-terminal-work/memo-controls-audit-v2.md');assert audit.is_file()
pre={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in root.rglob('*')if p.is_file()and'__pycache__'not in p.parts}
names=['baseline','terminal-only','icm-only','combined'];jobs=[]
for ci in range(14):
 for order in range(4):jobs.append({'job':len(jobs),'case':ci,'orderIndex':order,'seed':195701 if order%2==0 else 196798,'order':names[order:]+names[:order]})
target.mkdir(parents=True)
for name,data in [('cases.json',read(parent/'cases.json')),('jobs.json',jobs)]: (target/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-terminal-work','docs/research/solver-accuracy-terminal-work','.scratch/solver-accuracy-terminal-work']:paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=target/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
cap={'terminalEntries':20000,'terminalKeyBytes':16777216,'icmEntries':4096,'valueCells':250000}
m={'schema':'memo-fixed-work-v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'profileProtocolSha256':sha(parent/'manifest.json'),'sourceHashes':sources,'inputs':{name:sha(target/name)for name in ['cases.json','jobs.json']},'cases':14,'jobs':56,'groups':7,'jobsPerGroup':8,'successfulEpisodes':1024,'maximumStepCalls':8192,'maxMs':600000,'maxUpdates':1000000,'maxInformationSets':250000,'hardTimeoutSeconds':180,'nodeHeapMiB':1536,'modes':{'terminal-only':{**cap,'icmEntries':0},'icm-only':{**cap,'terminalEntries':0},'combined':cap},'parentOutputArtifacts':pm['parentOutputArtifacts'],'preWorkArtifacts':pre,'inheritedHistoricalAuditCount':38927,'nextHistoricalUnionExpected':42319,'controlsAuditSha256':sha(audit),'qualityOutcomesObservedBeforeFreeze':False,'qualityCasesAdded':0,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'goalComplete':False,'boundary':'Exposed finite fixed-work throughput diagnosis. Four Latin orders/two alternating fixed seeds, shared-process JIT/GC and local timing noise. Factory/compile and training measured before capture. Caps are logical, not heap bounds. No five-second strategy/quality/fresh acceptance or broad certificate.'}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocolSha256':sha(target/'manifest.json'),'sources':len(sources),'jobs':56,'modesPerJob':4,'preWorkArtifacts':len(pre)}),flush=True)

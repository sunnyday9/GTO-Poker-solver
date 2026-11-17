"""Bind the fixed-work profiling question before its measurements."""
from pathlib import Path
import datetime,hashlib,json,shutil
def read(p):return json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-terminal-work');protocol=root/'profile-protocol-v1';assert not protocol.exists();parent=Path('output/solver-accuracy-dense-worlds/progress-receipt-v1.json');assert sha(parent)=='7c55be95b8d65fbdd979c345b01fc5309df1131abd1c44d9f24c20653d6591b0';pm=read(parent)
assert len(pm['sourceHashes'])==825 and len(pm['artifacts'])==3388 and pm['preservationAudit']['historicalArtifactVersionsPreserved']==38927
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h,'Parent source drift '+name
for name,v in pm['artifacts'].items():assert sha(Path(name))==v['sha256'],'Parent artifact drift '+name
ledger={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in parent.parent.rglob('*')if p.is_file()and'__pycache__'not in p.parts};assert len(ledger)==3392
for folder in ['typecheck-v1','typecheck-v2']:assert read(root/folder/'receipt.json')['exitCode']==0
audit=Path('docs/research/solver-accuracy-terminal-work/source-audit-v1.md');assert audit.is_file()
cases=read(parent.parent/'protocol-v1/cases.json');assert len(cases)==14
protocol.mkdir(parents=True);(protocol/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8')
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-terminal-work','docs/research/solver-accuracy-terminal-work','.scratch/solver-accuracy-terminal-work']:paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=protocol/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
m={'schema':'terminal-work-profile-v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'parentReceiptSha256':sha(parent),'sourceHashes':sources,'inputs':{'cases.json':sha(protocol/'cases.json')},'cases':14,'seed':195701,'successfulEpisodes':1024,'maximumStepCalls':8192,'signatureCap':100000,'maxMs':600000,'maxUpdates':1000000,'maxInformationSets':250000,'hardTimeoutSeconds':180,'nodeHeapMiB':1536,'parentOutputArtifacts':ledger,'inheritedHistoricalAuditCount':38927,'nextHistoricalUnionExpected':38927+len(ledger),'sourceAuditSha256':sha(audit),'qualityCasesAdded':0,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'goalComplete':False,'boundary':'All14exposed river positions; fixed-work profiler/control equivalence and method counts only. Instrumentation timings are overlapping/overhead-affected; no cache speedup, fresh strategy acceptance, cold production or broad certificate.'}
(protocol/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocolSha256':sha(protocol/'manifest.json'),'sources':len(sources),'cases':14,'parentOutputArtifacts':len(ledger),'nextHistoricalUnionExpected':m['nextHistoricalUnionExpected']}),flush=True)

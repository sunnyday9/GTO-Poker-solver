"""Correct order balance before any timing outcomes; preserve unstarted v1."""
from pathlib import Path
from collections import Counter
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-terminal-work');parent=root/'memo-work-protocol-v1';target=root/'memo-work-protocol-v2';assert not target.exists()and not list(root.glob('memo-work-group-*-v1'));assert sha(parent/'manifest.json')=='071d772dfe3f539e778b62c622794b1d33f58a081521bf641bface373ca84fb8';pm=read(parent/'manifest.json')
assert read(root/'memo-work-freeze-command-v1/receipt.json')['exitCode']==0
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h and sha(parent/'source'/name)==h
for name,h in pm['inputs'].items():assert sha(parent/name)==h
for name,v in pm['preWorkArtifacts'].items():assert sha(Path(name))==v['sha256']
orders=[['baseline','terminal-only','combined','icm-only'],['terminal-only','icm-only','baseline','combined'],['icm-only','combined','terminal-only','baseline'],['combined','baseline','icm-only','terminal-only']];names=set(orders[0])
assert all(set(order)==names for order in orders)and all(set(order[p]for order in orders)==names for p in range(4));pairs=Counter((a,b)for order in orders for a,b in zip(order,order[1:]));assert len(pairs)==12 and set(pairs.values())=={1}
jobs=[{**j,'order':orders[j['orderIndex']]}for j in read(parent/'jobs.json')];assert len(jobs)==56
target.mkdir(parents=True)
for name,data in [('cases.json',read(parent/'cases.json')),('jobs.json',jobs)]: (target/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-terminal-work','docs/research/solver-accuracy-terminal-work','.scratch/solver-accuracy-terminal-work']:paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=target/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
m={**pm,'schema':'memo-fixed-work-v2','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'inputs':{name:sha(target/name)for name in ['cases.json','jobs.json']},'supersededProtocolSha256':sha(parent/'manifest.json'),'supersededProtocolJobs':56,'supersededProtocolJobsStarted':0,'supersededProtocolStatus':'unstarted-order-correction','parentLedgerVerificationReceipt':{'path':str(root/'memo-work-freeze-command-v1/receipt.json'),'sha256':sha(root/'memo-work-freeze-command-v1/receipt.json')},'orderBalance':'Each treatment once per ordinal position; each distinct directed immediate-predecessor pair once, pooled across alternating fixed seeds. Longer carryover/JIT/GC/system effects remain.','boundary':pm['boundary']+' V2 corrects only treatment order before timing; v1 planned56jobs remain unstarted. Balance is pooled across two seeds, not separate within each seed.'}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocolSha256':sha(target/'manifest.json'),'sources':len(sources),'jobs':56,'supersededJobsUnstarted':56,'distinctDirectedAdjacentPairs':len(pairs)}),flush=True)

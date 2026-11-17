"""Freeze a separate exposed identity-key development comparison."""
from pathlib import Path
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-terminal-work');parent=root/'memo-work-protocol-v2';target=root/'memo-identity-protocol-v1';assert not target.exists();assert sha(parent/'manifest.json')=='058793b6c0f204efa4beb1ae74141244da3f22f65573e1a4b40cbb251f2608c8';pm=read(parent/'manifest.json')
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h and sha(parent/'source'/name)==h
for name,h in pm['inputs'].items():assert sha(parent/name)==h
for folder in ['memo-v3-controls-v1','memo-v3-scope-controls-v1','memo-v3-typecheck-v1','memo-identity-typecheck-v1','memo-work-analysis-command-v2','work-outcome-command-v1']:assert read(root/folder/'receipt.json')['exitCode']==0
analysis_path=root/'memo-work-analysis-command-v2/artifacts/report.json';a=read(analysis_path);assert a['terminalJobs']==a['plannedJobs']==a['measuredJobs']==56 and not a['pendingGroups']
prior={analysis_path.as_posix():sha(analysis_path)}
for row in a['rows']:
 p=root/f"memo-work-group-{row['job']//8}-v2/artifacts/job-{row['job']:03}/artifacts/report.json";assert sha(p)==row['reportSha256'];prior[p.as_posix()]=sha(p)
for folder in ['memo-v3-controls-v1','memo-v3-scope-controls-v1']:
 r=read(root/folder/'artifacts/report.json');assert r['status']=='passed'
 for name,h in r['sourceHashes'].items():assert sha(Path(name))==h
assert len(read(root/'memo-v3-controls-v1/artifacts/report.json')['records'])==84 and read(root/'memo-v3-scope-controls-v1/artifacts/report.json')['terminal']==64
audit=Path('docs/research/solver-accuracy-terminal-work/memo-identity-source-audit-v1.md');assert audit.is_file()
jobs=[]
for ci in range(14):
 for seed in [195701,196798]:
  for order in [['baseline','combined'],['combined','baseline']]:jobs.append({'job':len(jobs),'case':ci,'seed':seed,'order':order})
assert len(jobs)==56
target.mkdir(parents=True)
for name,data in [('cases.json',read(parent/'cases.json')),('jobs.json',jobs)]: (target/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-terminal-work','docs/research/solver-accuracy-terminal-work','.scratch/solver-accuracy-terminal-work']:paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=target/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
m={**pm,'schema':'memo-identity-fixed-work-v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'inputs':{name:sha(target/name)for name in ['cases.json','jobs.json']},'priorWorkProtocolSha256':sha(parent/'manifest.json'),'priorWorkEvidence':prior,'modes':{'combined':pm['modes']['combined']},'identitySourceAuditSha256':sha(audit),'developmentSelectedAfterV2Timing':True,'orderBalance':'AB and BA separately for each seed; within-process carryover/JIT/GC and local timing noise remain.','boundary':'Exposed development follow-up: baseline versus combined identity-key-v3 at identical successful work. Two orders per fixed seed, factory-inclusive pre-capture elapsed. V2regressions and v1superseded56unstarted jobs retained. No cold5s, gain, fresh acceptance or broad GTO certificate.'}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocolSha256':sha(target/'manifest.json'),'sources':len(sources),'jobs':56,'modesPerJob':2,'priorWorkEvidence':len(prior)}),flush=True)

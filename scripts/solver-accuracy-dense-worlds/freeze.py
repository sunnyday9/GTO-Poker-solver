"""Freeze the complete exposed-case convergence diagnosis before outcomes."""
from pathlib import Path
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-dense-worlds');target=root/'protocol-v1';assert not target.exists()and not list(root.glob('group-*-v1'))
parent=Path('output/solver-accuracy-direct-response/progress-receipt-v1.json');assert sha(parent)=='53e4f59b69acad387ba7eaa799bc489918e691f95286092aa0bf1701e0bc4d04';pm=read(parent);assert len(pm['sourceHashes'])==785 and len(pm['artifacts'])==2818
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h,'Parent source drift '+name
for name,v in pm['artifacts'].items():assert sha(Path(name))==v['sha256'],'Parent artifact drift '+name
parent_artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in parent.parent.rglob('*')if p.is_file()and'__pycache__'not in p.parts};assert len(parent_artifacts)==2822
assert pm['preservationAudit']['historicalArtifactVersionsPreserved']==36105 and len(pm['preservationAudit']['additionalHistoricalArtifacts'])==757
for folder in ['mechanical-controls-v1','mechanical-controls-v2','mechanical-controls-v3','response-controls-v2','response-controls-v3','profile-controls-v3','job-controls-v1','job-controls-v2','resource-stop-green-v3','failed-work-green-v3','typecheck-v1','typecheck-v2','typecheck-v3','typecheck-v4','typecheck-v5','typecheck-v6','replay-controls-job-0-v1','replay-controls-job-1-v1','replay-controls-job-2-v1']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
for folder in ['mechanical-controls-v1','mechanical-controls-v2','mechanical-controls-v3','response-controls-v2','response-controls-v3','profile-controls-v3','job-controls-v1','job-controls-v2','resource-stop-green-v3','failed-work-green-v3']:
 r=read(root/folder/'artifacts/report.json');assert r['status']=='passed'
 for name,h in r['sourceHashes'].items():assert sha(Path(name))==h,'Mechanical source drift '+name
for folder in ['resource-stop-red-v2','failed-work-red-v2','resource-stop-red-v1','resource-stop-green-v2','failed-work-red-v1','failed-work-green-v2']:assert read(root/folder/'receipt.json')['exitCode']==1
audit=Path('docs/research/solver-accuracy-dense-worlds/prequality-audit-v3.md');assert audit.is_file()
old=Path('output/solver-accuracy-direct-response/quality-protocol-v1/cases.json');assert sha(old)==pm['artifacts'][old.as_posix()]['sha256'];cases=read(old);assert len(cases)==14
for c in cases:c['priorCohort']=c['cohort'];c['cohort']='exposed-diagnosis'
jobs=[]
for ci in range(14):
 for seed in [195701,196798]:jobs.append({'case':ci,'kind':'sampler-trajectory','seed':seed,'trainingMs':30000})
 jobs.append({'case':ci,'kind':'dense-trajectory','seed':None,'trainingMs':30000});jobs.append({'case':ci,'kind':'dense-cold','seed':None,'trainingMs':5000})
for i,j in enumerate(jobs):j['job']=i
target.mkdir(parents=True)
for name,data in [('cases.json',cases),('jobs.json',jobs)]: (target/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-dense-worlds','docs/research/solver-accuracy-dense-worlds','.scratch/solver-accuracy-dense-worlds']:
 paths.update(p for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=target/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
m={'schema':'riverlab.dense-world-diagnosis.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'parentReceiptSha256':sha(parent),'sourceHashes':sources,'inputs':{name:sha(target/name)for name in ['cases.json','jobs.json']},'cases':14,'jobs':56,'groups':7,'jobsPerGroup':8,'sampledTrajectoryJobs':28,'denseTrajectoryJobs':14,'denseColdJobs':14,'sampledMilestones':[1024,8192,65536,262144],'denseMilestones':[1,16,256,4096],'timeMilestones':[5000,15000,30000],'maximumEpisodes':1000000,'maximumPasses':1000000,'setupLimitMs':120000,'evaluationLimitMs':60000,'hardTimeoutSeconds':180,'nodeHeapMiB':1536,'denseLimits':{'maximumNodes':200000,'maximumWorlds':4096,'maximumCells':20000000,'maximumRows':250000,'maximumActionCells':2000000,'maximumDepth':256,'maximumDealAttempts':1000000,'maximumUtilityCache':20000,'maximumPasses':1000000},'parentOutputArtifacts':parent_artifacts,'inheritedHistoricalAuditCount':36105,'nextHistoricalUnionExpected':36105+len(parent_artifacts),'prequalityAuditSha256':sha(audit),'qualityOutcomesObservedBeforeFreeze':False,'freshAcceptance':False,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'broadGrade':None,'boundary':'Exposed finite river diagnosis. All56jobs/clock strata retained. No pure chance-only ablation across adaptive paths, multiplayer theorem, formal interval, broad/earlier-street, end-to-end five-second or practice adoption claim.'}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'sources':len(sources),'cases':14,'jobs':56,'parentOutputArtifacts':len(parent_artifacts),'nextHistoricalUnionExpected':m['nextHistoricalUnionExpected']}),flush=True)

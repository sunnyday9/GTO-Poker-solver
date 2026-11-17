"""Bind all quality sources, inputs, gates and resource denominators pre-outcome."""
from pathlib import Path
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-direct-response');target=root/'quality-protocol-v1';assert not target.exists() and not list(root.glob('group-*-v1'))
parent=Path('output/solver-accuracy-policy-population/mechanics-packet-v1/manifest.json');assert sha(parent)=='17e324d93be3e28f1a070f2a454cc5e063b3229f3ebb654316dd1bb7289f98ea';pm=read(parent)
assert len(pm['sourceHashes'])==753 and len(pm['artifacts'])==153 and pm['preservationAudit']['historicalArtifactVersionsPreserved']==35195 and pm['pokerQualityExperimentStarted'] is False
for name,h in pm['sourceHashes'].items():assert sha(Path(name))==h and sha(parent.parent/'source'/name)==h,'Parent source drift '+name
for name,v in pm['artifacts'].items():assert sha(Path(name))==v['sha256'],'Parent artifact drift '+name
assert read(Path('output/solver-accuracy-policy-population/mechanics-seal-command-v1/receipt.json'))['exitCode']==0
parent_artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in parent.parent.parent.rglob('*')if p.is_file() and '__pycache__'not in p.parts}
for folder in ['frozen-controls-v1','runner-controls-v1','runner-controls-v2','actual-controls-v1','actual-controls-v2','commit-green-v2','replay-input-green-v2','typecheck-v1','typecheck-v2','typecheck-v3','input-authoring-command-v1']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
for folder in ['frozen-controls-v1','runner-controls-v1','runner-controls-v2','actual-controls-v1','actual-controls-v2','commit-green-v2','replay-input-green-v2']:
 r=read(root/folder/'artifacts/report.json');assert r['status']=='passed'
 for name,h in r['sourceHashes'].items():assert sha(Path(name))==h,'Control source drift '+name
for folder in ['commit-red-v1','replay-input-red-v1']:assert read(root/folder/'receipt.json')['exitCode']==1
audit=Path('docs/research/solver-accuracy-direct-response/prequality-audit-v1.md');assert audit.is_file()
draft=root/'draft-inputs-v1';cases=read(draft/'cases.json');jobs=read(draft/'jobs.json');assert len(cases)==14 and len(jobs)==60
upstream=Path('output/solver-accuracy-root-index/progress-receipt-v1.json');assert sha(upstream)==pm['parentReceiptSha256'];ur=read(upstream)
old_cases_path=Path('output/solver-accuracy-root-index/matrix-v1/cases.json');assert sha(old_cases_path)==ur['artifacts'][old_cases_path.as_posix()]['sha256'];old_cases=read(old_cases_path)
assert read(draft/'manifest.json')['upstreamCasesSha256']==sha(old_cases_path)
for c in cases:
 if 'originalSlot'in c:assert c['fixture']==old_cases[c['originalSlot']]['fixture'] and c['position']==old_cases[c['originalSlot']]['position']
for j in jobs:
 if 'checkpoint' in j:assert sha(Path(j['checkpoint']))==j['checkpointSha256']==ur['artifacts'][j['checkpoint']]['sha256']
paths={Path(p)for p in pm['sourceHashes']}
for folder in ['scripts/solver-accuracy-direct-response','docs/research/solver-accuracy-direct-response','.scratch/solver-accuracy-direct-response']:
 paths.update(p for p in Path(folder).rglob('*')if p.is_file() and '__pycache__'not in p.parts)
target.mkdir(parents=True)
for name in ['cases.json','jobs.json','witness.json']:shutil.copyfile(draft/name,target/name)
sources={}
for p in sorted(paths):
 d=target/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d);assert sha(p)==sources[p.as_posix()]
manifest={'schema':'riverlab.direct-response-quality.v1','intent':'quality','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'parentMechanicsSha256':sha(parent),'parentSourcesVerified':753,'parentBoundArtifactsVerified':153,'parentOutputArtifacts':parent_artifacts,'inheritedHistoricalAuditCount':35195,'nextHistoricalUnionExpected':35195+len(parent_artifacts),'sourceHashes':sources,'inputs':{name:sha(target/name)for name in ['cases.json','jobs.json','witness.json']},'cases':14,'jobs':60,'freshAcceptanceCases':6,'coldCandidateJobs':28,'actualV9BaselineJobs':28,'warmWitnessJobs':4,'groups':6,'jobsPerGroup':10,'maximumRounds':3,'maximumPoliciesPerPlayer':3,'denominator':10,'hardTimeoutSeconds':120,'nodeHeapMiB':1536,'oracleLimits':{'maximumNodes':200000,'maximumWorlds':4096,'maximumWorldNodePlayerCells':20000000,'maximumDepth':256,'maximumDealAttempts':1000000,'maximumPolicyRows':2000000},'metaLimits':{'maximumTensorProfiles':20000,'maximumGridCandidates':300000,'maximumScalarTerms':100000000},'gate':'each original finite BR gain plus inherited sensitivity allowance <= 0.01*(rootPot for chips or total payout pool for ICM)','numericalIntervalCertified':False,'protocolDoc':'docs/research/solver-accuracy-direct-response/protocol.md','prequalityAuditSha256':sha(audit),'retainedControlFailures':{'commit-red-v1':1,'replay-input-red-v1':1},'candidateOutcomesObservedBeforeFreeze':False,'productionChanged':False,'productionEngine':'general-range-dcfr-v9','defaultMilliseconds':5000,'ordinaryPracticeCellsUngraded':64,'broadGrade':None,'boundary':'Finite canonical river diagnostic only. Frozen fresh/exposed cohorts and all60jobs/resources remain in denominator. No production adoption, formal intervals, arbitrary wagers, earlier-street/broad, end-to-end five-second or practice re-solving certification.'}
(target/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'sources':len(sources),'inputs':len(manifest['inputs']),'cases':14,'jobs':60,'parentOutputArtifacts':len(parent_artifacts),'nextHistoricalUnionExpected':manifest['nextHistoricalUnionExpected']}),flush=True)

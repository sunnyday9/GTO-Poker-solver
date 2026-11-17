"""Seal mechanical integration and recheck the entire inherited artifact union."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as stream:
  while block:=stream.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-policy-population');target=root/'mechanics-packet-v1'
assert not target.exists()
parent=Path('output/solver-accuracy-root-index/progress-receipt-v1.json')
assert sha(parent)=='789ad2b8c2d80019a6757cf5551ea4b05eca30d5bd52b735a23d9fb9cb93a854'
prior=read(parent);receipts=[parent]+[Path(p) for p in prior['preservationAudit']['priorReceiptHashes']]
for p,h in prior['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(p))==h
historical={}
for receipt in receipts:
 for name,v in read(receipt)['artifacts'].items():
  h=v['sha256'] if isinstance(v,dict) else v
  assert name not in historical or historical[name]==h
  historical[name]=h
assert len(historical)==35195
resolutions=prior['preservationAudit']['historicalPathResolutions']
assert set(resolutions)=={'CONTEXT.md'}
for name,v in resolutions.items():assert historical[name]==v['historicalSha256'] and sha(Path(v['preservedAt']))==v['historicalSha256'] and sha(Path(name))==v['liveSha256']
def check(item):
 name,h=item;path=Path(resolutions[name]['preservedAt']) if name in resolutions else Path(name)
 assert sha(path)==h,'Historical artifact drift '+name
with ThreadPoolExecutor(max_workers=4) as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
for name,h in prior['sourceHashes'].items():assert sha(Path(name))==h,'Parent source drift '+name
assert len(prior['sourceHashes'])==713
foundation=root/'foundation-packet-v3/manifest.json'
assert sha(foundation)=='b5b9e11ba5716a5050b5143d568f109b630f2464089f01b86cce376bf9d15474'
fm=read(foundation)
for name,h in fm['sourceHashes'].items():assert sha(Path(name))==h and sha(foundation.parent/'source'/name)==h
for name,v in fm['artifacts'].items():assert sha(Path(name))==v['sha256']
required=['bootstrap-command-v1','foundation-seal-command-v3','own-reach-controls-v1','typecheck-v5','poker-adapter-controls-v1','poker-adapter-controls-v2','finite-response-controls-v1','finite-response-controls-v2','mixture-deadline-green-v2','finite-population-controls-v1','finite-population-controls-v2','finite-population-controls-v3','population-budget-green-v2','response-packaging-green-v3','typecheck-v6','typecheck-v7','typecheck-v8','typecheck-v9','typecheck-v10','typecheck-v11']
for folder in required:assert read(root/folder/'receipt.json')['exitCode']==0,folder
assert read(root/'mixture-deadline-red-v1/receipt.json')['exitCode']==1
assert 'Missing expected exception' in (root/'mixture-deadline-red-v1/stderr.txt').read_text(encoding='utf8')
assert read(root/'population-budget-red-v1/receipt.json')['exitCode']==1
assert 'Missing expected exception' in (root/'population-budget-red-v1/stderr.txt').read_text(encoding='utf8')
assert read(root/'response-packaging-red-v2/receipt.json')['exitCode']==1
assert 'Missing expected exception' in (root/'response-packaging-red-v2/stderr.txt').read_text(encoding='utf8')
controls={}
for folder in ['own-reach-controls-v1','poker-adapter-controls-v1','poker-adapter-controls-v2','finite-response-controls-v1','finite-response-controls-v2','mixture-deadline-green-v2','finite-population-controls-v1','finite-population-controls-v2','finite-population-controls-v3','population-budget-green-v2','response-packaging-green-v3']:
 report=read(root/folder/'artifacts/report.json');assert report['status']=='passed'
 for name,h in report['sourceHashes'].items():assert sha(Path(name))==h,'Mechanical source drift '+name
 controls[folder]={'report':(root/folder/'artifacts/report.json').as_posix(),'sha256':sha(root/folder/'artifacts/report.json')}
audits=['docs/research/solver-accuracy-policy-population/poker-adapter-audit-v1.md','docs/research/solver-accuracy-policy-population/finite-response-audit-v1.md','docs/research/solver-accuracy-policy-population/poker-integration-audit-v2.md']
for name in audits:assert Path(name).is_file(),name
paths={Path(name) for name in prior['sourceHashes']}
for folder in ['scripts/solver-accuracy-policy-population','docs/research/solver-accuracy-policy-population','.scratch/solver-accuracy-policy-population']:
 paths.update(p for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
sources={p.as_posix():sha(p) for p in sorted(paths)}
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size} for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
for name,h in sources.items():
 destination=target/'source'/name;destination.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(name,destination);assert sha(destination)==h
manifest={'schema':'riverlab.policy-population-mechanics.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','goalComplete':False,'stageComplete':False,'broadAccuracyStatus':'partial','pokerQualityExperimentStarted':False,'productionChanged':False,'productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','defaultMilliseconds':5000,'ordinaryPracticeCellsUngraded':64,'sourceHashes':sources,'artifacts':artifacts,'controls':controls,'independentAudits':{p:sha(Path(p)) for p in audits},'parentReceiptSha256':sha(parent),'foundationManifestSha256':sha(foundation),'preservationAudit':{'status':'passed','priorReceiptHashes':{p.as_posix():sha(p) for p in receipts},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':713,'foundationSourcesUnchanged':len(fm['sourceHashes']),'foundationArtifactsVerified':len(fm['artifacts']),'unexplainedMismatches':[]},'retainedFailures':{'mixture-deadline-red-v1':1,'population-budget-red-v1':1,'oldSourcesAndReportsPreserved':True},'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'boundary':'Mechanical qualification of root-conditioned independent mixtures, finite canonical-river BR extraction, payoff tensors and known elementary response insertion only. No iterative candidate quality/fresh acceptance, unrestricted-wager, earlier-street, broad-range, formal interval, five-second or deployed repeated re-solving qualification. Keep the full broad goal active; freeze a separate quality protocol before candidate runs.'}
manifest['retainedFailures']['response-packaging-red-v2']=1
(target/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
print(json.dumps({'manifest':str(target/'manifest.json'),'sha256':sha(target/'manifest.json'),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical),'pokerQualityExperimentStarted':False}),flush=True)

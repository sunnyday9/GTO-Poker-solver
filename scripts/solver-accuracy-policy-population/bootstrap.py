"""Attach the new effort to the complete source-bound upstream experiment."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,shutil,tempfile,re
root=Path('output/solver-accuracy-policy-population');out=root/'preflight-v1';assert not out.exists()
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while block:=f.read(1024*1024):h.update(block)
 return h.hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
parent=Path('output/solver-accuracy-root-index/progress-receipt-v1.json');assert sha(parent)=='789ad2b8c2d80019a6757cf5551ea4b05eca30d5bd52b735a23d9fb9cb93a854';r=read(parent)
assert len(r['sourceHashes'])==713 and len(r['artifacts'])==4833 and r['goalComplete']is False and r['productionChanged']is False and r['ordinaryPracticeCellsUngraded']==64
for p,h in r['sourceHashes'].items():assert sha(Path(p))==h,'Parent source drift '+p
def check(item):
 p,v=item;h=v['sha256']if isinstance(v,dict)else v;assert sha(Path(p))==h,'Parent artifact drift '+p
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,r['artifacts'].items()),1):
  if i%1000==0:print(json.dumps({'parentArtifactsVerified':i,'total':4833}),flush=True)
assert r['preservationAudit']['historicalArtifactVersionsPreserved']==30362 and not r['preservationAudit']['unexplainedMismatches']
foundation=root/'foundation-packet-v3/manifest.json';assert sha(foundation)=='b5b9e11ba5716a5050b5143d568f109b630f2464089f01b86cce376bf9d15474';fm=read(foundation);assert len(fm['sourceHashes'])==8 and fm['pokerQualityExperimentStarted']is False
for p,h in fm['sourceHashes'].items():assert sha(Path(p))==h and sha(foundation.parent/'source'/p)==h
for p,v in fm['artifacts'].items():assert sha(Path(p))==v['sha256']
own=read(root/'own-reach-controls-v1/artifacts/report.json');assert own['status']=='passed'
for p,h in own['sourceHashes'].items():assert sha(Path(p))==h
for folder in ['foundation-seal-command-v3','own-reach-controls-v1','typecheck-v5']:assert read(root/folder/'receipt.json')['exitCode']==0
upstream_nav=Path(read(Path('output/solver-accuracy-root-index/preflight-v1/report.json'))['navigation'])/'graphify-out';navigation=None;vocab=set();nodes=None
if(upstream_nav/'graph.json').is_file():
 nav=Path(tempfile.mkdtemp(prefix='riverlab-population-nav-'));shutil.copytree(upstream_nav,nav/'graphify-out');navigation=str(nav);data=read(nav/'graphify-out/graph.json');nodes=len(data['nodes'])
 for n in data['nodes']:
  for c in re.findall(r'[^\W\d_]+',n.get('label','')or'',re.UNICODE):
   for p in re.findall(r'[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+',c)or[c]:
    if 3<=len(p)<=30:vocab.add(p.lower())
 (nav/'graphify-out/.vocab.txt').write_text('\n'.join(sorted(vocab)),encoding='utf8')
out.mkdir(parents=True);report={'parentReceiptSha256':sha(parent),'parentSourceFilesUnchanged':713,'parentArtifactsVerified':4833,'inheritedHistoricalAuditCount':30362,'nextFullHistoricalUnionExpected':35195,'historicalBoundary':'The immediately preceding complete seal revalidated30362olderversions; this preflight verifies all4833newparentartifacts and713sources. Reaudit the full35195union at the next stage seal.','foundationManifestSha256':sha(foundation),'foundationSourcesVerified':8,'foundationArtifactsVerified':len(fm['artifacts']),'ownReachSourcesVerified':len(own['sourceHashes']),'pokerQualityExperimentStarted':False,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'upstreamCompletionDependencySatisfied':True,'navigation':navigation,'navigationNodes':nodes,'relevantVocabulary':sorted(vocab&{'policy','game','state','action','reach','history','observation','node'}),'navigationBoundary':'Fresh copy of old partial pre-path-qualified graph; current sources/controls remain authoritative. No old graph mutated.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

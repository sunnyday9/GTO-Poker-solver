"""Archive the mathematical component without claiming stage/poker completion."""
from pathlib import Path
import hashlib,json,shutil,datetime
root=Path('output/solver-accuracy-policy-population');out=root/'foundation-packet-v3';assert not out.exists()
read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for version in [1,2]:
 packet=root/f'foundation-source-v{version}';manifest=read(packet/'manifest.json')
 for p,h in manifest.items():assert sha(packet/p)==h
 for p,h in read(root/f'meta-controls-v{version}/artifacts/report.json')['sourceHashes'].items():assert sha(packet/Path(p).name)==h
for folder in ['meta-controls-v1','meta-controls-v2','meta-controls-v3','rational-controls-v1','rational-controls-v2','rational-controls-v3','typecheck-v1','typecheck-v2','typecheck-v3','typecheck-v4','overflow-green-v3']:
 assert read(root/folder/'receipt.json')['exitCode']==0,folder
assert read(root/'overflow-red-v2-source/receipt.json')['exitCode']==1
meta=read(root/'meta-controls-v3/artifacts/report.json');rational=read(root/'rational-controls-v3/artifacts/report.json');overflow=read(root/'overflow-green-v3/artifacts/report.json')
for p,h in meta['sourceHashes'].items():assert sha(Path(p))==h
assert rational['fixturesSha256']==sha(root/'meta-controls-v3/artifacts/fixtures.json')and rational['nodeReportSha256']==sha(root/'meta-controls-v3/artifacts/report.json')and rational['sourceSha256']==sha(Path('scripts/solver-accuracy-policy-population/check-rational.py'))
assert len(rational['checks'])==6 and overflow['status']=='passed';assert overflow['currentSourceSha256']==sha(Path('scripts/solver-accuracy-policy-population/meta.ts'))and overflow['controlSourceSha256']==sha(Path('scripts/solver-accuracy-policy-population/check-overflow.ts'))
audit=Path('docs/research/solver-accuracy-policy-population/foundation-audit.md');assert sha(audit)=='780076d5a09bc8f629d3e2c5d8303dc33e1bb507e0f4f1f3de8783538fa342df'
paths=[p for folder in ['scripts/solver-accuracy-policy-population','docs/research/solver-accuracy-policy-population']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts];sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.population-mathematical-foundation.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'stageComplete':False,'broadGoalComplete':False,'pokerQualityExperimentStarted':False,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'scope':'Independent normal-form tensor/grid/gap arithmetic only','sourceHashes':sources,'artifacts':artifacts,'controls':{'fixtures':6,'nontrivialNinePlayerProfiles':512,'coordinationGridPoints':1331,'singletonRestrictedGap':0,'singletonOriginalFullGain':0.125,'retainedOldOverflowRed':True,'currentOverflowExplicitlyRejected':True,'typecheckPassed':True},'upstreamTrainingManifestSha256':'37846cc09872ba79337f2084bc6d9ee0a8897cf733c3613bbdba1fba939c89a9','completeUpstreamParentReceipt':None,'dependency':'Finish and independently audit/replay/seal the root-index140jobs/280outputs before freezing any poker-quality experiment here. This packet is not a full historical-lineage seal.','boundary':'No extensive-game policy mixture, response oracle, poker accuracy, broad upper bound, five-second or deployed re-solving certificate. All prior failures and64ungradedcategories remain in scope.'}
(out/'manifest.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'packet':str(out),'sha256':sha(out/'manifest.json'),'sources':len(sources),'artifacts':len(artifacts),'stageComplete':False,'pokerQualityExperimentStarted':False}))

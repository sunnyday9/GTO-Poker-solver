from pathlib import Path
import datetime,hashlib,json,shutil
target=Path('output/solver-accuracy-broad/exposed-paired-v1');old=Path('output/solver-accuracy-texas/acceptance-v1');baseline=Path('output/solver-accuracy-broad/baseline-v1').resolve()
if target.exists():raise RuntimeError('Never overwrite paired protocol')
target.mkdir(parents=True);shutil.copyfile(old/'cases.json',target/'cases.json')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
paths=[p for p in Path('src').rglob('*') if p.is_file()]+list(Path('scripts/solver-accuracy-broad').glob('*.ts'))+[Path('scripts/independent-evaluation/river-reference.ts'),Path('scripts/independent-evaluation/contract.ts'),Path('scripts/independent-multiway-evaluation/reference.ts'),Path('scripts/independent-earlier-evaluation/contract.ts')]
hashes={}
for p in paths:
 dst=target/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m={'schema':'riverlab.broad-exposed-paired.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'baseline':str(baseline),'baselineManifestSha256':sha(baseline/'manifest.json'),'casesSha256':sha(target/'cases.json'),'seeds':[61511,72931],'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000,'referenceMaximumNodes':25000,'exposed':True,'boundary':'Exposed weighted river development matrix; pure public-state cache compared with pre-cache v4. Does not complete broad GTO verification or validate realistic preflop/full-hand accuracy.'}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'sourceFiles':len(hashes)}))

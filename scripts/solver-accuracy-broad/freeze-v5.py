from pathlib import Path
import datetime,hashlib,json,shutil
target=Path('output/solver-accuracy-broad/fresh-v5-v1');baseline=Path('output/solver-accuracy-broad/exposed-paired-v1').resolve();sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert not (target/'manifest.json').exists();inputs=json.loads((target/'input-receipt.json').read_text(encoding='utf8'));assert sha(target/'cases.json')==inputs['casesSha256']
paths=[p for p in Path('src').rglob('*') if p.is_file()]+list(Path('scripts/solver-accuracy-broad').glob('*.ts'))+[Path('scripts/independent-evaluation/river-reference.ts'),Path('scripts/independent-evaluation/contract.ts'),Path('scripts/independent-multiway-evaluation/reference.ts'),Path('scripts/independent-earlier-evaluation/contract.ts')]
hashes={}
for p in paths:
 dst=target/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m={'schema':'riverlab.broad-fresh-v5.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'baseline':str(baseline),'baselineManifestSha256':sha(baseline/'manifest.json'),'casesSha256':sha(target/'cases.json'),'inputReceiptSha256':sha(target/'input-receipt.json'),'seeds':inputs['seeds'],'maxMs':inputs['maxMs'],'maxUpdates':inputs['maxUpdates'],'maxInformationSets':inputs['maxInformationSets'],'referenceMaximumNodes':inputs['referenceMaximumNodes'],'exposed':False,'boundary':inputs['boundary'],'candidateScope':{'path':'docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json','sha256':sha(Path('docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json'))}}
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'sourceFiles':len(hashes)}))

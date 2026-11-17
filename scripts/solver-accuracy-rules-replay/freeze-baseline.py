from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior=Path('output/solver-accuracy-broad/progress-receipt-v1.json');assert sha(prior)=='d9a22a8ab8d08079b11ed685554df93693fc5e27db0ca8a68e1fac1f91aeb91d'
receipt=json.loads(prior.read_text(encoding='utf8'));target=Path('output/solver-accuracy-rules-replay/baseline-v5-v1');assert not target.exists();target.mkdir(parents=True)
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[Path(p) for p in ['tests/general-solver.test.ts','tests/practice-comparison.test.ts','tests/training-support.test.ts']];hashes={}
for p in paths:
 assert sha(p)==receipt['frozenSourceHashes'][p.as_posix()]
 dst=target/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
(target/'manifest.json').write_text(json.dumps({'schema':'riverlab.pot-merge-baseline.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'previousReceipt':{'path':str(prior),'sha256':sha(prior)},'boundary':'Immutable v5 source before equal-eligible contribution tier correction.'},indent=2)+'\n',encoding='utf8');print(json.dumps({'baseline':str(target),'files':len(hashes),'sha256':sha(target/'manifest.json')}))

from pathlib import Path
import datetime,hashlib,json,shutil,sys
source=Path(sys.argv[1]);target=Path(sys.argv[2])
if target.exists():raise RuntimeError('Never overwrite broader protocol')
target.mkdir(parents=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for name in ['cases.json','input-receipt.json']:shutil.copyfile(source/name,target/name)
paths=list(json.loads(Path('output/texas-repair/final-delivery-receipt.json').read_text(encoding='utf8'))['frozenSourceHashes'])
paths += ['scripts/solver-accuracy-next/broader.ts','scripts/solver-accuracy-next/river-reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/contract.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/independent-earlier-evaluation/contract.ts','vitest.config.ts','tests/river-reference-next.test.ts']
hashes={}
for p in paths:
 dst=target/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p]=sha(dst)
(target/'manifest.json').write_text(json.dumps({'schema':'riverlab.broader-finite.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'casesSha256':sha(target/'cases.json'),'inputReceiptSha256':sha(target/'input-receipt.json'),'ownerDataUsed':False,'boundary':'Independent exact finite river controls, restricted private ranges. Thirty deeper preflop attempts are execution-only, not accuracy grades.'},indent=2)+'\n',encoding='utf8')
print(json.dumps({'protocol':str(target),'manifestSha256':sha(target/'manifest.json')}))

from pathlib import Path
import datetime,hashlib,json,shutil,sys
inputs=Path(sys.argv[1]);target=Path(sys.argv[2]);baseline=Path('output/solver-accuracy-texas/baseline-v1').resolve()
if target.exists():raise RuntimeError('Never overwrite protocol')
target.mkdir(parents=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for name in ['cases.json','input-receipt.json']:shutil.copyfile(inputs/name,target/name)
paths=[p for p in Path('src').rglob('*') if p.is_file()]
paths+=list(Path('scripts/solver-accuracy-texas').glob('*.ts'))+[Path('scripts/independent-evaluation/river-reference.ts'),Path('scripts/independent-evaluation/contract.ts'),Path('scripts/independent-multiway-evaluation/reference.ts'),Path('scripts/independent-earlier-evaluation/contract.ts')]
hashes={}
for p in paths:
 dst=target/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m=json.loads((inputs/'input-receipt.json').read_text(encoding='utf8'));m.update(schema='riverlab.texas-informed-acceptance.v1',frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),sourceHashes=hashes,baseline=str(baseline),baselineManifestSha256=sha(baseline/'manifest.json'))
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'sourceFiles':len(hashes)}))

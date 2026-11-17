from pathlib import Path
import hashlib,json,shutil
root=Path('output/solver-accuracy-root-index');out=root/'reference-repair-protocol-v1';assert not out.exists()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();read=lambda p:json.loads(p.read_text(encoding='utf8'))
protocol=root/'matrix-v1';m=read(protocol/'manifest.json');assert sha(protocol/'manifest.json')=='37846cc09872ba79337f2084bc6d9ee0a8897cf733c3613bbdba1fba939c89a9'
assert read(root/'reference-repair-red-v1/receipt.json')['exitCode']==1 and read(root/'reference-repair-green-v1/receipt.json')['exitCode']==0
paths={Path(p)for p in m['sourceHashes']};paths.update(Path('scripts/solver-accuracy-root-index')/p for p in ['reference-repair.ts','finite-repair.ts','check-reference-repair.ts','recover-finite.ts','freeze-reference-repair.py'])
for p,h in m['sourceHashes'].items():assert sha(Path(p))==h
slots=[i for i,c in enumerate(read(protocol/'cases.json'))if c['id']=='fresh-root65-three-river-chip-ev'];assert len(slots)==8
sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
receipt={'trainingManifestSha256':sha(protocol/'manifest.json'),'sourceHashes':sources,'slots':slots,'plannedProfiles':16,'originalErrorsRetained':True,'trainingUpdates':0,'repair':'Only initialize independent ICM baseline for ICM objectives; chip-EV uses unused zero vector. All8finite fixture controls preserve previous defined numeric values.','timingBoundary':'Post-freeze repair controls and supplemental processing may overlap background benchmark work; wall-clock episode counts are descriptive, not isolated performance measurements.'}
(out/'manifest.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'sha256':sha(out/'manifest.json'),'sources':len(sources),'slots':slots,'profiles':16}))

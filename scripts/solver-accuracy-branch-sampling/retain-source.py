from pathlib import Path
import hashlib,json,shutil,sys
base=Path('scripts/solver-accuracy-branch-sampling');out=Path('output/solver-accuracy-branch-sampling')/sys.argv[1]
assert not out.exists();out.mkdir(parents=True);manifest={}
for p in sorted([*base.glob('*.ts'),base/'tsconfig.json']):
 shutil.copyfile(p,out/p.name);manifest[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')

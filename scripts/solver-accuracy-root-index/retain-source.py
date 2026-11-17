from pathlib import Path
import hashlib,json,shutil,sys
base=Path('scripts/solver-accuracy-root-index');out=Path('output/solver-accuracy-root-index')/sys.argv[1]
assert not out.exists();out.mkdir(parents=True);manifest={}
for p in sorted(base.iterdir()):
 if p.is_file():shutil.copyfile(p,out/p.name);manifest[p.name]=hashlib.sha256(p.read_bytes()).hexdigest()
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')

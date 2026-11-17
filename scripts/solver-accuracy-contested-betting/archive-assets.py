from pathlib import Path
import hashlib,json,shutil,zipfile
root=Path('output/solver-accuracy-contested-betting');out=root/'compiled-assets-v1';oracle=root/'oracle-integrity-v1';assert not out.exists() and not oracle.exists()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
assets={p.as_posix():sha(p) for p in Path('dist').rglob('*') if p.is_file()}
for name in ['compiled-workers-v1','practice-hands-v1']:
 r=read(root/name/'artifacts/frozen-inputs.json')
 for n,h in r['assets'].items():assert sha(Path('dist/assets')/n)==h,(name,n)
legacy=read(root/'compiled-legacy-v1/artifacts/frozen-inputs.json');assert sha(Path('dist/assets')/legacy['worker'])==legacy['workerSha256']
for n,h in read(root/'browser-qa-v1/artifacts/result.json')['workerAssets'].items():assert sha(Path('dist/assets')/n)==h
out.mkdir()
for n,h in assets.items():
 p=Path(n);d=out/p.relative_to('dist');d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);assert sha(d)==h
(out/'manifest.json').write_text(json.dumps({'compiledAssets':assets,'actualCompiledWorkerReceiptsMatch':True,'sourceProtocolSha256':sha(root/'validation-v1/manifest.json'),'boundary':'Existing tested build archived without rebuilding.'},indent=2)+'\n',encoding='utf8')
install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'));wheel=Path('output/solver-accuracy-broad/pokerkit-research-v1')/install['wheel'];assert sha(wheel)==install['wheelSha256'];files={}
with zipfile.ZipFile(wheel) as z:
 for n in z.namelist():
  if n.startswith('pokerkit/') and n.endswith('.py'):
   expected=hashlib.sha256(z.read(n)).hexdigest();assert sha(Path(install['target'])/n)==expected,n;files[n]=expected
assert files;oracle.mkdir();(oracle/'report.json').write_text(json.dumps({'status':'passed','wheelSha256':sha(wheel),'installedSourceHashes':files,'sourceFilesChecked':len(files),'projectDependenciesChanged':False},indent=2)+'\n',encoding='utf8');print(json.dumps({'assets':len(assets),'oracleSources':len(files)}))

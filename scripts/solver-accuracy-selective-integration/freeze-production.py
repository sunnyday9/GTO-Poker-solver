from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-selective-integration/validation-source-v1');assets=Path('output/solver-accuracy-selective-integration/compiled-assets-v1');assert not out.exists() and not assets.exists()
scopePath=Path('docs/validation/practice-candidate-scope-selective-actions-2026-11-15-v8-v1.json');scope=json.loads(scopePath.read_text(encoding='utf8'))
for n,h in scope['policySources'].items():assert sha(Path(n))==h
paths={p for folder in ['src','tests','scripts/solver-accuracy-selective-integration','.scratch/solver-accuracy-selective-integration'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts};paths.update([scopePath,Path('docs/adr/0010-selective-updater-action-traversal.md'),Path('package.json'),Path('package-lock.json'),Path('tsconfig.json'),Path('vite.config.ts')]);sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
compiled={}
for p in sorted(Path('dist').rglob('*')):
 if p.is_file():
  d=assets/p.relative_to('dist');d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);compiled[p.as_posix()]=sha(d)
(out/'manifest.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'sourceScopeSha256':sha(scopePath),'compiledAssets':compiled,'parentExperimentReceiptSha256':sha(Path('output/solver-accuracy-adaptive-sampling/progress-receipt-v1.json')),'boundary':'Actual integrated source and compiled assets. Integration controls reuse exposed cases and do not create new acceptance.'},indent=2)+'\n',encoding='utf8');print(json.dumps({'sources':len(sources),'assets':len(compiled),'scopeSha256':sha(scopePath)}))

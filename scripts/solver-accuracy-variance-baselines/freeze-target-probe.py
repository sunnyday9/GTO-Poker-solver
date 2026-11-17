from pathlib import Path
import datetime,hashlib,json,shutil
root=Path('output/solver-accuracy-variance-baselines');out=root/'probe-target-v1';assert not out.exists();out.mkdir(parents=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();read=lambda p:json.loads(p.read_text(encoding='utf8'));old=read(root/'probe-v1/manifest.json');assert sha(root/'probe-v1/manifest.json')=='03d69aa2a5d3fce6de3c093708d6bac37ffe19ce9923e06e2393ca9d4e4c4bbe'
for n,h in old['sourceHashes'].items():assert sha(Path(n))==h
assert read(root/'typecheck-v5/receipt.json')['exitCode']==0;cases=read(root/'probe-v1/cases.json');(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');inputs={n:h for n,h in old['inputs'].items()if not n.endswith('/cases.json')};inputs[(out/'cases.json').as_posix()]=sha(out/'cases.json')
for c in cases:
 p=root/'probe-results-v1/artifacts'/(c['id']+'-estimates.f64');inputs[p.as_posix()]=sha(p)
paths={Path(n)for n in old['sourceHashes']};paths.update(p for p in Path('scripts/solver-accuracy-variance-baselines').rglob('*')if p.is_file()and'__pycache__'not in p.parts);sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
m={**old,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'inputs':inputs,'baseProbeSha256':sha(root/'probe-v1/manifest.json'),'criticRole':'Updater private cards rather than current acting private cards; all other controls unchanged.','boundary':'After six original variance outcomes, freeze a single predictor-input hypothesis and all same hand strata before new outcomes. Matched zero samples must be bitwise equal. Restricted fixed-policy estimator probe, not poker quality.'};(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'sha256':sha(out/'manifest.json'),'sources':len(sources),'cases':len(cases)}))

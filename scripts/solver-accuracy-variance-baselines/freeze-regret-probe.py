from pathlib import Path
import datetime,hashlib,json,shutil
root=Path('output/solver-accuracy-variance-baselines');out=root/'probe-regrets-v1';assert not out.exists();out.mkdir(parents=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();read=lambda p:json.loads(p.read_text(encoding='utf8'));old=read(root/'probe-v1/manifest.json')
for n,h in read(root/'probe-fold-v1/manifest.json')['sourceHashes'].items():assert sha(Path(n))==h
assert read(root/'typecheck-v8/receipt.json')['exitCode']==0;cases=read(root/'probe-v1/cases.json');(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');inputs={n:h for n,h in old['inputs'].items()if not n.endswith('/cases.json')};inputs[(out/'cases.json').as_posix()]=sha(out/'cases.json')
for c in cases:
 for folder in ['probe-results-v1','probe-target-results-v1']:
  p=root/folder/'artifacts'/(c['id']+'-baseline.json.gz');inputs[p.as_posix()]=sha(p)
paths={Path(n)for n in old['sourceHashes']};paths.update(p for p in Path('scripts/solver-accuracy-variance-baselines').rglob('*')if p.is_file()and'__pycache__'not in p.parts);sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
m={**old,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'inputs':inputs,'trainingEpisodes':0,'evaluationSeed':173101,'metrics':['root-value variance','per-action root regret variance','trace and maximum root regret variance'],'methods':['zero','acting-critic','updater-critic','cut','cut-and-fold-baseline'],'boundary':'After root-value probes, predeclare the full action-regret metric on fresh evaluation seed/worlds before its outcomes. Fixed policy/critics and all same hand strata. Root average control pointwise; no strategic accuracy claim.'};(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'sha256':sha(out/'manifest.json'),'sources':len(sources),'cases':len(cases)}))

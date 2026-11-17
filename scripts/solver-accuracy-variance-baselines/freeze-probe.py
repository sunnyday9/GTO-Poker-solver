from pathlib import Path
import datetime,hashlib,json,shutil
out=Path('output/solver-accuracy-variance-baselines/probe-v1');assert not out.exists();out.mkdir(parents=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();read=lambda p:json.loads(p.read_text(encoding='utf8'));parent=Path('output/solver-accuracy-public-context/progress-receipt-v1.json');assert sha(parent)=='e1f8b5786194337b453bfd46899c4138154987bd1579d29dbd5f3759b94686db';previous=read(parent)
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h
for name in ['operator-green-v2','learned-proof-v1','typecheck-v4']:assert read(Path('output/solver-accuracy-variance-baselines')/name/'receipt.json')['exitCode']==0
original=read(Path('output/solver-accuracy-public-context/development-v1/cases.json'));cases=[];inputs={}
for slot,c in enumerate(original):
 if c['method']=='context'and c['budgetKind']=='offline-sixty-seconds'and c['id'].startswith('broad-preflop-'):
  directory=Path(f'output/solver-accuracy-public-context/development-results-v1/artifacts/slot-{slot:03d}');cases.append({**c,'originalSlot':slot,'directory':directory.as_posix()})
  for n in ['result.json','context-checkpoint.json.gz']:inputs[(directory/n).as_posix()]=sha(directory/n)
assert len(cases)==2;(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');inputs[(out/'cases.json').as_posix()]=sha(out/'cases.json');paths={Path(n)for n in previous['sourceHashes']};paths.update(p for p in Path('scripts/solver-accuracy-variance-baselines').rglob('*')if p.is_file()and'__pycache__'not in p.parts);sources={}
for p in sorted(paths):
 d=out/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
(out/'manifest.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'inputs':inputs,'parentReceiptSha256':sha(parent),'alpha':.1,'maxBaselineRows':25000,'trainingEpisodes':2048,'samplesPerHand':1024,'trainingSeed':173021,'evaluationSeed':173029,'maximumWallMs':120000,'boundary':'Before variance outcomes. Fixed parent policy, three own-card indices0/mid/last, separate learned-baseline and evaluation RNG seeds. Learned values only control variates; no policy learning/adoption/accuracy claim.'},indent=2)+'\n',encoding='utf8');print(json.dumps({'sourceFiles':len(sources),'cases':len(cases),'sha256':sha(out/'manifest.json')}))

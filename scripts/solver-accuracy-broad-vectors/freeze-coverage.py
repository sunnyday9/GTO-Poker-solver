from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-broad-vectors/final-coverage-development-v1');assert not out.exists();out.mkdir(parents=True)
old=json.loads(Path('output/solver-accuracy-broad-vectors/development-v1/cases.json').read_text());cases=[]
for identity,engines in [('broad-preflop-6way-20bb-chip-ev',['v6','feasible8','feasible32']),('broad-preflop-9way-100bb-icm',['v6','feasible8','feasible32'])]:
 c=next(c for c in old if c['id']==identity);c.pop('engines')
 cases.extend({**c,'engine':e} for e in engines)
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n');paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-broad-vectors').glob('*') if p.suffix in ['.ts','.py']]+[Path(p) for p in ['scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/contract.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/independent-earlier-evaluation/contract.ts']];hashes={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m={'schema':'riverlab.conditional-vector-fresh-development.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'casesSha256':sha(out/'cases.json'),'baseReceiptSha256':sha(Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json')),'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000,'slots':len(cases),'coverageSamples':512,'coverageSeed':350123,'exposed':True,'boundary':'Exposed development only. Each slot runs a fresh hidden Node process with unchanged5s/100kupdates/250kinfosets/2GBheap. River finite-game gains graded against1percent rootpot; broad ALL preflop execution/coverage only, never accuracy grades. Then512 independent fresh physical uniform ALL deals evaluate only final-policy untrained-decision reach, not exploitability or whole-hand re-solving. Retain resource exits/failures; not unseen acceptance.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

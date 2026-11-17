from pathlib import Path
import datetime,hashlib,json,shutil,itertools
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-suits/fast-offline-development-v2');assert not out.exists();out.mkdir(parents=True)
old=json.loads(Path('output/solver-accuracy-broad-vectors/development-v1/cases.json').read_text());cases=[]
for identity in ['broad-preflop-6way-20bb-chip-ev','broad-preflop-9way-100bb-icm']:
 c=next(c for c in old if c['id']==identity);c.pop('engines');cases.extend({**c,'engine':e,'budget':{'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000}} for e in ['v6','fast'])
for identity in ['broad-preflop-6way-20bb-chip-ev','broad-preflop-9way-100bb-icm']:
 c=next(c for c in old if c['id']==identity);c.pop('engines',None);c['id']+='-offline60';cases.extend({**c,'engine':e,'budget':{'maxMs':60000,'maxUpdates':1000000,'maxInformationSets':1000000}} for e in ['v6','fast'])
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-suits').glob('*') if p.suffix in ['.ts','.py']]+[Path(p) for p in ['scripts/solver-accuracy-broad-vectors/final-coverage.ts','scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/contract.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/independent-earlier-evaluation/contract.ts']];hashes={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m={'schema':'riverlab.suit-quotient-development.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'casesSha256':sha(out/'cases.json'),'baseReceiptSha256':sha(Path('output/solver-accuracy-broad-vectors/progress-receipt-v1.json')),'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000,'slots':len(cases),'coverageSamples':512,'coverageSeed':350123,'exposed':True,'boundary':'Exposed broad ALL preflop execution/coverage only. Four5s/100kupdates/250kinfosets slots and four offline60s/1Mupdates/1Minfosets slots, budgets matched within each case. Fresh hidden2GBheap Node process per slot. No accuracy grade, live default unchanged, retain limits/failures and no convergence/adoption claim.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

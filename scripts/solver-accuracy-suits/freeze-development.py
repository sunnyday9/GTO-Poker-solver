from pathlib import Path
import datetime,hashlib,json,shutil,itertools
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-suits/development-v1');assert not out.exists();out.mkdir(parents=True)
old=json.loads(Path('output/solver-accuracy-broad-vectors/development-v1/cases.json').read_text());cases=[]
for identity in ['broad-preflop-6way-20bb-chip-ev','broad-preflop-9way-100bb-icm','unseen-6way-chip-ev-board2']:
 c=next(c for c in old if c['id']==identity);c.pop('engines');cases.extend({**c,'engine':e} for e in ['v6','suit'])
for objective in ['chip-ev','icm']:
 f={'id':'monotone-suit-3way-'+objective,'stacks':[4,4,4],'button':2,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','3c','4c','5c','7c'],'prefix':[],'ranges':[[{'cards':[rank+a,rank+b],'weight':1} for a,b in itertools.combinations('cdhs',2)] for rank in 'AKQ'],'objective':objective,'payouts':[100,60,0]}
 p={'street':'river','stacks':f['stacks'],'button':f['button'],'smallBlind':f['smallBlind'],'bigBlind':f['bigBlind'],'ante':f['ante'],'board':f['board'],'actions':f['prefix'],'ranges':['AA','KK','QQ'],'objective':f['objective'],'payouts':f['payouts']}
 cases.extend({'id':f['id'],'fixture':f,'position':p,'seed':74111,'engine':e} for e in ['v6','suit'])
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-suits').glob('*') if p.suffix in ['.ts','.py']]+[Path(p) for p in ['scripts/solver-accuracy-broad-vectors/final-coverage.ts','scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/contract.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/independent-earlier-evaluation/contract.ts']];hashes={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);hashes[p.as_posix()]=sha(dst)
m={'schema':'riverlab.suit-quotient-development.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':hashes,'casesSha256':sha(out/'cases.json'),'baseReceiptSha256':sha(Path('output/solver-accuracy-broad-vectors/progress-receipt-v1.json')),'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000,'slots':len(cases),'coverageSamples':512,'coverageSeed':350123,'exposed':True,'boundary':'Exposed development, fresh hidden Node process per slot, unchanged5s/100kupdates/250kinfosets/2GBheap. Finite river unilateral gains gate1percent rootpot/totalpayout. ALL preflop execution and fresh frozen-policy coverage only, no accuracy grade. Retain every limit/failure; no production adoption or multiplayer convergence claim.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

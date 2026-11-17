from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-continuations/selector-protocol-v1');assert not out.exists();out.mkdir(parents=True)
board=['2c','3d','7h','9s','Tc'];ranges=[ [{'cards':['As','Ad'],'weight':1},{'cards':['Qc','Jc'],'weight':.4}], [{'cards':['Ah','Ac'],'weight':.6},{'cards':['Qc','Jd'],'weight':1}], [{'cards':['Ks','Kd'],'weight':1},{'cards':['As','Qd'],'weight':.5}]]
fixtures=[]
for n,objective in [(2,'chip-ev'),(3,'chip-ev'),(3,'icm')]:
 r=ranges[:n] if n==3 else [ranges[0],[{'cards':['As','Kh'],'weight':.6},{'cards':['Jh','8h'],'weight':1}]]
 f={'id':f'complete-river-selector-{n}way-{objective}','stacks':[4]*n,'button':n-1,'smallBlind':1,'bigBlind':2,'ante':0,'board':board,'prefix':[],'ranges':r,'objective':objective,'payouts':[100,50] if n==2 else [100,60,0]};fixtures.append(f)
(out/'fixtures.json').write_text(json.dumps(fixtures,indent=2)+'\n')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-continuations').glob('*') if p.suffix in ['.ts','.py']]+[Path(p) for p in ['scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/contract.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/independent-earlier-evaluation/contract.ts','scripts/independent-earlier-evaluation/profile.ts']];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
m={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'fixturesSha256':sha(out/'fixtures.json'),'cutoffs':[0,1],'policySeeds':[1,17,31],'maxPlansPerPlayer':4096,'maxJointChoices':1000000,'tolerance':1e-9,'boundary':'Authored complete tiny actual river Holdem: exact private-menu representation and original-game BR/realization controls only. Not broad strategy accuracy or a validated blueprint. Incomplete-library and naive-lift mutations must be detected. No production adoption.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json')}))

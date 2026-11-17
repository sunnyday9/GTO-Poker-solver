from pathlib import Path
import datetime,hashlib,json,shutil,itertools
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-baselines');out=root/'positive-development-v1';assert not out.exists();out.mkdir(parents=True)
prior=root/'development-v1';base=json.loads((prior/'cases.json').read_text());records={}
for name,digest in json.loads((prior/'manifest.json').read_text())['sourceHashes'].items():
 p=prior/'source'/name;assert sha(p)==digest;dst=out/'source'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[name]=digest
for p in Path('scripts/solver-accuracy-baselines').glob('*'):
 if p.is_file() and p.suffix in ['.ts','.py','.json']:
  dst=out/'source'/p;shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
shutil.copyfile(prior/'probes.json',out/'probes.json')
positions=[c for c in base if c['method']=='v6' and not c.get('fixture')]
six=next(c for c in base if c.get('fixture') and len(c['position']['stacks'])==6);f=six['fixture'];rootActor=(f['button']+1)%6
known=set(f['board'])|{card for p,r in enumerate(f['ranges']) if p!=rootActor for card in r[0]['cards']};deck=[r+s for r in '23456789TJQKA' for s in 'cdhs' if r+s not in known];pairs=list(itertools.combinations(deck,2));wide=[{'cards':list(pairs[i*(len(pairs)-1)//64]),'weight':[.3,.55,.8,1][i%4]} for i in range(65)]
for objective in ['chip-ev','icm']:
 fixture={**f,'id':'support65-six-player-'+objective,'ranges':[wide if p==rootActor else [{'cards':r[0]['cards'],'weight':1}] for p,r in enumerate(f['ranges'])],'objective':objective};position={**six['position'],'objective':objective,'ranges':[','.join(''.join(h['cards'])+':'+str(h['weight']) for h in r) for r in fixture['ranges']]};positions.append({'id':fixture['id'],'position':position,'fixture':fixture,'seed':89173})
cases=[]
for c in positions:
 for ms in [5000,15000]:
  for method in ['v6','positive']:cases.append({'id':c['id'],'position':c['position'],'fixture':c.get('fixture'),'seed':c['seed'],'method':method,'budgetKind':'cold-time','maxMs':ms,'maxUpdates':100000 if ms==5000 else 300000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'probesSha256':sha(out/'probes.json'),'supportDiagnosisSha256':sha(root/'support-diagnosis-v2/artifacts/report.json'),'positiveSeamCheckSha256':sha(root/'positive-check-v1/artifacts/report.json'),'priorProtocolSha256':sha(prior/'manifest.json'),'limits':{'nodeHeapMB':2048,'maxInformationSets':250000,'maxVisitsOutcome':512,'childTimeoutSeconds':180},'gate':'Every exact original finite river-game gain <=1%root pot or total payouts; broad preflop probes/execution remain ungraded. No adoption based on this narrow matrix.','coldBudget':'Compile, actual GeneralSolver constructor and updates included; startup, source checks, grading/probes and output serialization excluded.','boundary':'Frozen before positive-proposal timed outcomes. Actual production sampler/dispatch/caches retained via an explicit test-only trainer seam. Opponent proposals gain .1exploration only on outcome episodes; baseline prediction disabled. New65support cases are authored development variations on an exposed public root, not fresh acceptance.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases),'wideRootSeatOneBased':rootActor+1}))

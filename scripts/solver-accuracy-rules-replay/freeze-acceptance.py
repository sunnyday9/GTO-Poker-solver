from pathlib import Path
import datetime,hashlib,json,shutil
out=Path('output/solver-accuracy-rules-replay/acceptance-v6-v1');assert not out.exists();out.mkdir(parents=True);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('output/solver-accuracy-broad/fresh-v5-v1/cases.json');cases=json.loads(old.read_text(encoding='utf8'));new_ids=[]
holes=['AsKd','AhKs','AdKh','2s3s','4s5s','6s7s','8s9s','2d3d','4d5d']
for n in [5,9]:
 for objective in ['chip-ev','icm']:
  identity=f'fresh-folded-tie-{n}configured-3active-{objective}';new_ids.append(identity)
  cases.append({'id':identity,'stacks':[6,6,6]+[100]*(n-3),'button':2,'smallBlind':1,'bigBlind':2,'ante':0,'board':['Qc','Jc','Tc','4h','5h'],'prefix':['fold']*(n-5)+['call','call','call','fold','check','check','r:2','call','call','fold'],'ranges':[[{'cards':[h[:2],h[2:]],'weight':1}] for h in holes[:n]],'objective':objective,'payouts':[(n-p)**2*10 for p in range(n)]})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[Path('scripts/solver-accuracy-rules-replay')/name for name in ['run.ts','reference.ts']]+[Path('scripts/independent-evaluation/river-reference.ts'),Path('scripts/independent-evaluation/contract.ts'),Path('scripts/independent-multiway-evaluation/reference.ts'),Path('scripts/independent-earlier-evaluation/contract.ts')];sources={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[p.as_posix()]=sha(dst)
baseline=Path('output/solver-accuracy-rules-replay/baseline-v5-v1').resolve();m={'schema':'riverlab.corrected-pot-acceptance.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':sources,'baseline':str(baseline),'baselineManifestSha256':sha(baseline/'manifest.json'),'casesSha256':sha(out/'cases.json'),'seeds':[83117,94723],'maxMs':5000,'maxUpdates':100000,'maxInformationSets':250000,'referenceMaximumNodes':250000,'newCaseIds':new_ids,'reusedExposedCases':{'path':str(old),'sha256':sha(old),'count':10},'candidateScope':{'path':'docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json','sha256':sha(Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json'))},'boundary':'Corrected independent eligible-pot reference evaluates BOTH old v5 and candidate v6. Ten exposed scaled weighted river cases plus four fresh folded-contribution tie controls; two seeds,56slots. No unrestricted/broad preflop or whole-hand GTO certificate.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)*4}))

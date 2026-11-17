from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-exact-menu');out=root/'development-v1';assert not out.exists();out.mkdir(parents=True)
oldroot=Path('output/solver-accuracy-policy-continuations');old=json.loads((oldroot/'oracle-development-v1/cases.json').read_text());cases=[]
for oldslot in [0,3]:
 c=old[oldslot];tables=[]
 for round in [0,1]:
  src=oldroot/f'oracle-results-v1/artifacts/slot-{oldslot}/round-{round}-responses.json';dst=out/f'witnesses/slot-{oldslot}-round-{round}.json';dst.parent.mkdir(exist_ok=True);shutil.copyfile(src,dst);tables.append({'path':dst.relative_to(out).as_posix(),'sha256':sha(dst)})
 familyId=json.loads((oldroot/f'oracle-results-v1/artifacts/slot-{oldslot}/round-2.json').read_text())['familyId']
 for ms in [5000,15000]:
  for library in ['diagnostic-four','saved-six']:
   for method in ['exact','sampled']:
    cases.append({'id':c['id'],'fixture':c['fixture'],'seed':c['seed'],'method':method,'library':library,'familyId':familyId if library=='saved-six' else None,'witnesses':tables if library=='saved-six' else [],'maxMs':ms,'maxUpdates':100000 if ms==5000 else 300000})
  for method in ['uncut','v6']:
   cases.append({'id':c['id'],'fixture':c['fixture'],'seed':c['seed'],'method':method,'library':None,'maxMs':ms,'maxUpdates':100000 if ms==5000 else 300000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for folder in ['scripts/solver-accuracy-exact-menu','scripts/solver-accuracy-policy-continuations','scripts/solver-accuracy-continuations','scripts/solver-accuracy-broad-vectors'] for p in Path(folder).rglob('*') if p.is_file() and p.suffix in ['.ts','.py','.json'] and '__pycache__' not in p.parts]+[Path(p) for p in ['scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-multiway-evaluation/reference.ts','package.json','package-lock.json']];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'previousReceiptSha256':sha(oldroot/'progress-receipt-v1.json'),'controls':sha(root/'exact-check-v2/artifacts/report.json'),'gate':'All original-game unilateral gains <=1%root pot for chips or total payouts for ICM. Exposed development only.','coldBudget':'Constructor plus updates counted; process startup and input/source-hash validation excluded; evaluation and checkpoint I/O excluded.','resourceLimits':{'nodeHeapMB':2048,'privateSupportProduct':4096,'publicNodes':20000,'numericCells':16000000,'rows':250000,'childTimeoutSeconds':120},'boundary':'Frozen before new timed outcomes. Original saved response teachers are exposed development information; no fresh acceptance claim. Exact and sampled differ in update granularity; iteration counts are not equivalent.'}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

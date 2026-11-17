from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-exact-menu');out=root/'feedback-development-v1';assert not out.exists();out.mkdir(parents=True)
prior=root/'development-v1';m=json.loads((prior/'manifest.json').read_text());records={}
for name,digest in m['sourceHashes'].items():
 p=prior/'source'/name;assert sha(p)==digest;dst=out/'source'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[name]=digest
for name in ['feedback-slot.ts','freeze-feedback.py','run-fresh.py']:
 p=Path('scripts/solver-accuracy-exact-menu')/name;dst=out/'source'/p;shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
old=json.loads((prior/'cases.json').read_text());cases=[{'id':c['id'],'fixture':c['fixture'],'maxMs':c['maxMs'],'maxUpdates':c['maxUpdates']} for c in old if c['method']=='exact' and c['library']=='diagnostic-four'];(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'fixedLibraryProtocolSha256':sha(prior/'manifest.json'),'rounds':3,'gate':'All original-game gains <=1%root pot or total payouts. Exposed development only.','coldBudget':'One common5s/15s deadline includes all three constructors, intermediate exact BR teachers, I/O and updates. Remaining time divided among remaining rounds. Final grading excluded.','limits':m['resourceLimits'],'boundary':'Frozen before feedback outcomes, after preliminary fixed-library development. No unseen acceptance claim; same explicit finite fixtures.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

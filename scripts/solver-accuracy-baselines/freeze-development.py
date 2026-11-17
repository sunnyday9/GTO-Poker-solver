from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-baselines');out=root/'development-v1';assert not out.exists();out.mkdir(parents=True)
shutil.copyfile(root/'probes-v1.json',out/'probes.json')
old=json.loads(Path('output/solver-accuracy-policy-continuations/oracle-development-v1/cases.json').read_text());broad=json.loads(Path('output/solver-accuracy-broad-vectors/development-v1/cases.json').read_text());cases=[]
for slot in [0,3]:
 c=old[slot]
 for kind,ms,updates in [('fixed-attempts',120000,4096),('cold-time',5000,100000),('cold-time',15000,300000)]:
  for method in ['none','public','own']+(['v6'] if kind=='cold-time' else []):cases.append({'id':c['id'],'position':c['position'],'fixture':c['fixture'],'seed':c['seed'],'method':method,'budgetKind':kind,'maxMs':ms,'maxUpdates':updates})
for c in broad:
 if not c.get('fixture'):
  for method in ['none','public','own','v6']:cases.append({'id':c['id'],'position':c['position'],'seed':c['seed'],'method':method,'budgetKind':'cold-time','maxMs':5000,'maxUpdates':100000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n')
paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-baselines').rglob('*') if p.is_file() and p.suffix in ['.ts','.py','.json']]+[Path(p) for p in ['scripts/solver-accuracy-policy-continuations/public-cache.ts','scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-multiway-evaluation/reference.ts','package.json','package-lock.json']];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'probesSha256':sha(out/'probes.json'),'previousReceiptSha256':sha(Path('output/solver-accuracy-exact-menu/progress-receipt-v1.json')),'controls':{name:sha(root/name/'artifacts/report.json') for name in ['operator-check-v2','profile-check-v1']},'gate':'Every original finite-game gain <=1%root pot or total payouts. Broad execution/probe coverage is ungraded.','predictionSettings':{'maxEntries':8192,'alpha':.25,'clip':'sum starting chips for chip EV; sum payouts for ICM','keys':'exact current board/public history, plus target; own mode also exact target private cards. No strategy key abstraction.'},'limits':{'nodeHeapMB':2048,'rows':250000,'publicCacheNodes':8192,'maxVisits':4096,'childTimeoutSeconds':180},'timing':'Cold compute includes compile/constructor/updates; startup, source validation, grading and serialization excluded. Fixed4096attempts are not equal to v6updates.','boundary':'Frozen before timed outcomes. Exposed development; production-style root-stratified chance with balanced attempted targets, external<=64support/outcomeotherwise. Positive opponent exploration differs from production outcome sampling. Full-action and heads-up-vector dispatch are not reproduced; v6 is a separate control.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

from pathlib import Path
import datetime,hashlib,json,shutil,subprocess
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-adaptive-sampling');out=root/'development-v1';assert not out.exists();out.mkdir(parents=True)
old=json.loads(Path('output/solver-accuracy-support-correction/validation-v1/cases.json').read_text(encoding='utf8'));base=[c for c in old if c['method']=='v7' and c['maxMs']==5000 and c.get('fixture') and c['seed']in [89173,72211]];cases=[]
for c in base:
 for kind,ms,updates in [('fixed-work',120000,8192),('cold-time',5000,100000)]+([('offline',30000,500000)] if c['id'].startswith('acceptance-supported-outcome-1-') else []):
  for method in ['v7','adaptive']:cases.append({**c,'method':method,'budgetKind':kind,'maxMs':ms,'maxUpdates':updates})
broad=[c for c in old if c['method']=='v7' and not c.get('fixture')]
for c in broad:
 for method in ['v7','adaptive']:cases.append({**c,'method':method,'budgetKind':'cold-time','maxMs':5000,'maxUpdates':100000})
six=next(c for c in broad if len(c['position']['stacks'])==6);pre=json.loads(json.dumps(six));pre['id']='mixed-preflop-6way-narrow-root';pre['position']['button']=0;pre['position']['ranges'][3]='AsAd,KcKd'
flop=json.loads(json.dumps(six));flop['id']='mixed-flop-6way-narrow-root';flop['position'].update(street='flop',button=0,board=['Qh','8c','3d']);flop['position']['ranges'][1]='AsAd,KcKd'
for c in [pre,flop]:
 for method in ['v7','adaptive']:cases.append({**c,'method':method,'budgetKind':'cold-time','maxMs':5000,'maxUpdates':100000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8')
command=['node','--import','tsx','scripts/solver-accuracy-adaptive-sampling/make-probes.ts',str(out/'cases.json'),str(out/'probes.json')];p=subprocess.run(command,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW);(out/'probe-generation-stdout.txt').write_bytes(p.stdout);(out/'probe-generation-stderr.txt').write_bytes(p.stderr);assert p.returncode==0,p.stderr
oldProbes=json.loads(Path('output/solver-accuracy-support-correction/validation-v1/probes.json').read_text(encoding='utf8'));newProbes=json.loads((out/'probes.json').read_text(encoding='utf8'));assert all(next(n for n in newProbes if n['id']==o['id'])['observations']==o['observations'] for o in oldProbes)
paths=[p for folder in ['src','scripts/solver-accuracy-adaptive-sampling'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path(p) for p in ['scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-multiway-evaluation/reference.ts','scripts/solver-accuracy-baselines/sampler.ts','package.json','package-lock.json']];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'probesSha256':sha(out/'probes.json'),'priorReceiptSha256':sha(Path('output/solver-accuracy-support-correction/progress-receipt-v1.json')),'mechanicsSha256':sha(root/'check-v2/artifacts/report.json'),'gate':'Every declared original river-game gain<=1%root pot or total payouts; no grade for broad execution/probes.','forecast':{'maxPublicNodes':12000,'maxDepth':256,'maxExternalVisits':4096,'maxUpdaterCombos':64,'unknown':'supported outcome fallback','cardsPayoffsAndLearnedPoliciesUsed':False},'limits':{'nodeHeapMB':2048,'informationSets':250000,'childTimeoutSeconds':180},'coldBudget':'Compile, constructor and public forecast included; startup, source checks, independent evaluation/probes and serialization excluded.','boundary':'Frozen before outcomes. All finite fixtures are exposed development, including retained v7 regressions. Broad all-wide probes are byte-equivalent observations; mixed preflop/flop probes are new and ungraded. No production adoption or unseen acceptance claim.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

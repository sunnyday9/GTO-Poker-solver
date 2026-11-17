from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-adaptive-sampling');prior=root/'development-v1';out=root/'selective-development-v1';assert not out.exists();out.mkdir(parents=True);old=json.loads((prior/'manifest.json').read_text(encoding='utf8'));records={}
for name,digest in old['sourceHashes'].items():
 src=prior/'source'/name;assert sha(src)==digest;assert sha(Path(name))==digest,'Original development source drift '+name;dst=out/'source'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);records[name]=digest
for p in Path('scripts/solver-accuracy-adaptive-sampling').glob('*'):
 if p.is_file() and p.suffix in ['.ts','.py','.json']:
  dst=out/'source'/p;shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
cases=json.loads((prior/'cases.json').read_text(encoding='utf8'))
for c in cases:
 if c['method']=='adaptive':c['method']='selective'
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');shutil.copyfile(prior/'probes.json',out/'probes.json')
manifest={**old,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'previousDevelopmentProtocolSha256':sha(prior/'manifest.json'),'selectiveMechanicsSha256':sha(root/'selective-check-v1/artifacts/report.json'),'selection':{'candidateUpdaterCombos':[65,256],'maximumRangeTimesWorstVisits':8192,'oldAllNarrowPreserved':True,'unknownOrExcess':'supported outcome fallback'},'boundary':'Frozen before selective outcomes, after failed all-narrow development. All finite cases exposed; same resource/time/gain gates and probes. No fresh acceptance or production adoption claim.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

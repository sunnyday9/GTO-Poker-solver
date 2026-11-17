from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-adaptive-sampling');out=root/'acceptance-v1';assert not out.exists();out.mkdir(parents=True);prior=root/'selective-development-v1';m=json.loads((prior/'manifest.json').read_text(encoding='utf8'));records={}
for name,digest in m['sourceHashes'].items():
 src=prior/'source'/name;assert sha(src)==digest;assert sha(Path(name))==digest;dst=out/'source'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);records[name]=digest
for p in Path('scripts/solver-accuracy-adaptive-sampling').glob('*'):
 if p.is_file() and p.suffix in ['.ts','.py','.json']:
  dst=out/'source'/p;shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
layouts=json.loads((root/'acceptance-preparation-v1/layouts.json').read_text(encoding='utf8'));q=json.loads((root/'resource-qualification-v1/artifacts/report.json').read_text(encoding='utf8'));assert sha(root/'acceptance-preparation-v1/layouts.json')==q['inputSha256'];scenarios=list(dict.fromkeys(c['scenario'] for c in layouts));cases=[];chosen=[]
for scenario in scenarios:
 qualified=next((r for r in q['results'] if r['scenario']==scenario and r['resourceEligible']),None);assert qualified,'No structurally qualified layout '+scenario;c=next(c for c in layouts if c['scenario']==scenario and c['layout']==qualified['layout']);chosen.append(qualified)
 for objective in ['chip-ev','icm']:
  fixture={**c['fixture'],'id':'fresh-selective-'+scenario+'-'+objective,'objective':objective};position={**c['position'],'objective':objective}
  for seed in [93217,93229]:
   for method in ['v7','selective']:cases.append({'id':fixture['id'],'fixture':fixture,'position':position,'cohort':'fresh-acceptance','method':method,'budgetKind':'cold-time','seed':seed,'maxMs':5000,'maxUpdates':100000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');(out/'probes.json').write_text('[]\n',encoding='utf8');manifest={**m,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'casesSha256':sha(out/'cases.json'),'probesSha256':sha(out/'probes.json'),'resourceQualificationSha256':sha(root/'resource-qualification-v1/artifacts/report.json'),'selectedLayouts':chosen,'priorProtocolSha256':sha(prior/'manifest.json'),'boundary':'Fresh authored finite river acceptance, frozen before training/BR outcomes. Structural layout selection uses only public action work and support counts, with no quality outcomes.3/5/6player fields,151/211/65/129wide supports and multiple uncertain ranges. No all-street/broad ordinary-practice certificate or production integration claim.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases),'chosen':[(r['scenario'],r['layout']) for r in chosen]}))

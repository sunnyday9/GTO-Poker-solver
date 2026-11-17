from pathlib import Path
import hashlib,json,sys
root=Path('output/solver-accuracy-branch-sampling');out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));manifest=hashlib.sha256((root/'matrix-v1/manifest.json').read_bytes()).hexdigest();checks=[];jobs=[]
for group,start in enumerate(range(0,78,12)):
 report=read(root/f'replay-group-{group}-v1/artifacts/report.json');assert report['start']==start and report['stop']==min(78,start+12)and report['manifestSha256']==manifest
 checks.extend(report['checks']);jobs.extend(report['jobs'])
assert len(checks)==156 and len(jobs)==78 and len({(c['slot'],c['output'])for c in checks})==156
report={'planned':156,'measured':sum(c['status']=='passed'for c in checks),'checks':checks,'jobs':jobs,'manifestSha256':manifest,'boundary':'Seven bounded groups, all profiles retained. Sampled256row raw-byte replay and complete finite-oracle re-evaluation, frozen numeric lookup only; menu archives separately hash checked. No strategy-quality or world-sampler-resume certificate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'planned':156,'passed':report['measured'],'childFailures':sum(j['exitCode']!=0 for j in jobs)}))
sys.exit(0 if all(j['exitCode']==0 for j in jobs)and all(c['status']in ['passed','not-measured']for c in checks)else 1)

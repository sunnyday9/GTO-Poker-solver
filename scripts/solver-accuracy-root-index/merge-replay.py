from pathlib import Path
import hashlib,json,sys
root=Path('output/solver-accuracy-root-index');out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True);checks=[];jobs=[];manifest=hashlib.sha256((root/'matrix-v1/manifest.json').read_bytes()).hexdigest()
for group in range(12):
 p=root/f'replay-group-{group}-v1';receipt=json.loads((p/'receipt.json').read_text(encoding='utf8'));assert receipt['exitCode']==0;r=json.loads((p/'artifacts/report.json').read_text(encoding='utf8'));assert r['manifestSha256']==manifest;assert r['start']==12*group and r['stop']==min(140,12*group+12);checks.extend(r['checks']);jobs.extend(r['jobs'])
assert len(checks)==280 and len(jobs)==140 and len({(c['slot'],c['output'])for c in checks})==280;assert all(c['status']in ['passed','not-measured']for c in checks)
report={'planned':280,'measured':sum(c['status']=='passed'for c in checks),'checks':checks,'jobs':jobs,'manifestSha256':manifest,'boundary':'All12bounded primary replay groups retained. Original fresh chip-EV oracle errors remain not-measured here, supplemented separately by repaired complete oracle double replay. Numeric lookup only, separate menu archive hashes, no sampler resume or strategy certificate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'planned':280,'measured':report['measured']}))

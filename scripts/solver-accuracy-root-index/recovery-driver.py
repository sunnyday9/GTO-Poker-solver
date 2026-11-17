from pathlib import Path
import json,subprocess,sys,time,hashlib
root=Path('output/solver-accuracy-root-index');protocol=root/'matrix-v1';repair=root/'reference-repair-protocol-v1';out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');rm=read(repair/'manifest.json');started=time.monotonic()
# Await all finite phases; do not select from their outcomes or retrain failed rows.
finite=[p for p in m['phaseOrder']if m['phases'][p]['kind']=='finite']
while not all((root/(p+'-results-v1')/'receipt.json').exists()for p in finite):
 assert time.monotonic()-started<700,'Waiting resource budget exceeded'
 time.sleep(2)
jobs=[];rows=[]
for slot in rm['slots']:
 directory=out/f'slot-{slot:03d}';command=['node','--max-old-space-size=2048','--import','tsx',str(repair/'source/scripts/solver-accuracy-root-index/recover-finite.ts'),str(protocol),str(slot),str(repair),str(directory)]
 with(out/f'slot-{slot:03d}.stdout').open('wb')as stdout,(out/f'slot-{slot:03d}.stderr').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait()
 jobs.append({'slot':slot,'exitCode':p.returncode})
 if(directory/'report.json').exists():rows.extend(read(directory/'report.json')['records'])
 else:rows.extend({'slot':slot,'output':o,'status':'supplemental-process-failure','grade':None}for o in ['average','current'])
 (out/'partial-report.json').write_text(json.dumps({'jobs':jobs,'records':rows},indent=2),encoding='utf8');print(json.dumps(jobs[-1]),flush=True)
assert len(rows)==16
report={'planned':16,'measured':sum(r['status']=='supplemental-evaluated'for r in rows),'jobs':jobs,'records':rows,'repairManifestSha256':hashlib.sha256((repair/'manifest.json').read_bytes()).hexdigest(),'primaryErrorsRetained':True,'trainingUpdates':0}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');sys.exit(0 if all(j['exitCode']==0 for j in jobs)else 1)

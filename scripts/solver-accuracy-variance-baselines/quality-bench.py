from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();phase=sys.argv[2];out=Path(sys.argv[3]).resolve();assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');rows=[];assert read(Path('output/solver-accuracy-variance-baselines/quality-rules-replay-v1/artifacts/report.json'))['counts']=={'matched':16};assert read(Path('output/solver-accuracy-variance-baselines/quality-rules-export-v1/artifacts/manifest.json'))['protocolSha256']==hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest();family=m['families'][phase];started=time.monotonic()
for slot,c in enumerate(cases):
 if c['phase']!=phase:continue
 remaining=family['totalSeconds']-(time.monotonic()-started);record={'slot':slot,'id':c['id'],'method':c['method'],'phase':phase,'seed':c['seed'],'budgetKind':c['budgetKind'],'trainingKind':c['trainingKind'],'grade':None};target=out/f'slot-{slot:03d}'
 if remaining<5:record.update(status='driver-resource-budget-not-run',childExitCode=None)
 else:
  command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-variance-baselines/quality-slot.ts'),str(protocol),str(slot),str(target)];record['command']=command;t=time.monotonic()
  with open(out/f'slot-{slot:03d}.stdout','wb')as stdout,open(out/f'slot-{slot:03d}.stderr','wb')as stderr:
   p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=min(m['limits']['childSeconds'],max(1,remaining-3)))
   except subprocess.TimeoutExpired:p.kill();p.wait();record['timeout']=True
  record.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-t)
  if(target/'result.json').exists():record.update(read(target/'result.json'))
  else:record['status']='resource-or-process-failure'
 rows.append(record);(out/'partial-report.json').write_text(json.dumps({'phase':phase,'results':rows},indent=2),encoding='utf8');print(json.dumps({k:record.get(k)for k in ['slot','id','method','budgetKind','status','childExitCode','error']}),flush=True)
assert len(rows)==family['slots'];(out/'report.json').write_text(json.dumps({'phase':phase,'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'boundary':'Every planned phase row, resource stop and execution failure retained. No accuracy pass from absent fixed attacks.'},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['childExitCode']==0 and r['status']=='evaluated'for r in rows)else 1)

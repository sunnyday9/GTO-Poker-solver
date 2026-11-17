from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();phase=sys.argv[2];out=Path(sys.argv[3]).resolve();assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');rows=[];started=time.monotonic();limit=m['phases'][phase]['totalSeconds']
for slot,c in enumerate(cases):
 if c['phase']!=phase:continue
 remaining=limit-(time.monotonic()-started);record={k:c[k]for k in ['id','family','phase','target','seed']};record.update(slot=slot,grade=None);directory=out/f'slot-{slot:03d}'
 if remaining<5:record.update(status='driver-resource-budget-not-run',childExitCode=None)
 else:
  command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-unilateral-responses/slot.ts'),str(protocol),str(slot),str(directory)];record['command']=command;start=time.monotonic()
  with open(out/f'slot-{slot:03d}.stdout','wb')as stdout,open(out/f'slot-{slot:03d}.stderr','wb')as stderr:
   p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=min(m['limits']['childSeconds'],max(1,remaining-3)))
   except subprocess.TimeoutExpired:p.kill();p.wait();record['timeout']=True
  record.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-start)
  if(directory/'result.json').exists():record.update(read(directory/'result.json'))
  else:record['status']='resource-or-process-failure'
 rows.append(record);(out/'partial-report.json').write_text(json.dumps({'phase':phase,'results':rows},indent=2),encoding='utf8');print(json.dumps({k:record.get(k)for k in ['slot','id','target','seed','status','childExitCode','error']}),flush=True)
assert len(rows)==m['phases'][phase]['slots'];(out/'report.json').write_text(json.dumps({'phase':phase,'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'boundary':'Every declared target/seed retained, including execution/resource failures. No adaptive responder selection or absent-attack pass.'},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['status']=='evaluated'and r['childExitCode']==0 for r in rows)else 1)

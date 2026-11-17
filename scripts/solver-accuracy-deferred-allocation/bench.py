from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();phase=sys.argv[2];out=Path(sys.argv[3]).resolve();assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');assert read(Path('output/solver-accuracy-deferred-allocation/rules-replay-v1/artifacts/report.json'))['counts']=={'matched':20};jobs=[];rows=[];started=time.monotonic()
for slot,c in enumerate(cases):
 if c['phase']!=phase:continue
 remaining=m['phases'][phase]['totalSeconds']-(time.monotonic()-started);directory=out/f'slot-{slot:03d}';job={'slot':slot,'id':c['id'],'allocation':c['allocation'],'representation':c['representation'],'budgetKind':c['budgetKind'],'phase':phase};records=[]
 if remaining<5:job.update(status='driver-resource-budget-not-run',childExitCode=None)
 else:
  command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-deferred-allocation/slot.ts'),str(protocol),str(slot),str(directory)];job['command']=command;t=time.monotonic()
  with open(out/f'slot-{slot:03d}.stdout','wb')as stdout,open(out/f'slot-{slot:03d}.stderr','wb')as stderr:
   p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=min(m['limits']['childSeconds'],max(1,remaining-3)))
   except subprocess.TimeoutExpired:p.kill();p.wait();job['timeout']=True
  job.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-t,status='finished')
  if(directory/'result.json').exists():records=read(directory/'result.json')['records']
  elif(directory/'partial-result.json').exists():records=read(directory/'partial-result.json')['records']
 for output in ['average','current']:
  found=[r for r in records if r['output']==output];assert len(found)<=1
  record=found[0]if found else{**{k:c[k]for k in ['id','family','phase','allocation','representation','seed','budgetKind']},'slot':slot,'output':output,'grade':None,'status':job['status']if job['status']=='driver-resource-budget-not-run'else'resource-or-process-failure'};record.update(childExitCode=job['childExitCode'],timeout=job.get('timeout',False));rows.append(record)
 jobs.append(job);(out/'partial-report.json').write_text(json.dumps({'phase':phase,'jobs':jobs,'results':rows},indent=2),encoding='utf8');print(json.dumps({'slot':slot,'id':c['id'],'allocation':c['allocation'],'representation':c['representation'],'budgetKind':c['budgetKind'],'childExitCode':job['childExitCode'],'outputs':[{k:r.get(k)for k in ['output','status','error']}for r in rows[-2:]]}),flush=True)
assert len(jobs)==m['phases'][phase]['jobs']and len(rows)==2*len(jobs);(out/'report.json').write_text(json.dumps({'phase':phase,'jobs':jobs,'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'boundary':'All jobs and both output readers retained, including partially completed evaluation and resource/timeout rows. Same-checkpoint outputs; no pass from absent attacks.'},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['status']=='evaluated'for r in rows)and all(j['childExitCode']==0 for j in jobs)else 1)

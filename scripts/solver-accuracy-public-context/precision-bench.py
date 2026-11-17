from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');started=time.monotonic();rows=[None]*len(cases)
def run(slot):
 c=cases[slot];remaining=m['limits']['driverTotalSeconds']-(time.monotonic()-started);record={'slot':slot,'id':c['id'],'method':c['method'],'originalSlot':c['originalSlot'],'budgetKind':c['budgetKind'],'grade':None}
 if remaining<5:return{**record,'status':'driver-resource-budget-not-run','childExitCode':None}
 command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-public-context/precision-slot.ts'),str(protocol),str(slot),str(out/f'slot-{slot:03d}')];record['command']=command;t=time.monotonic()
 with open(out/f'slot-{slot:03d}.stdout','wb')as stdout,open(out/f'slot-{slot:03d}.stderr','wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:p.wait(timeout=min(m['limits']['childTimeoutSeconds'],max(1,remaining-3)))
  except subprocess.TimeoutExpired:p.kill();p.wait();record['timeout']=True
 record.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-t);path=out/f'slot-{slot:03d}/result.json'
 if path.exists():record.update(read(path))
 else:record['status']='resource-or-process-failure'
 return record
with ThreadPoolExecutor(max_workers=m['limits']['parallelProcesses'])as pool:
 for f in as_completed({pool.submit(run,i):i for i in range(len(cases))}):
  r=f.result();rows[r['slot']]=r;(out/'partial-report.json').write_text(json.dumps({'results':rows},indent=2),encoding='utf8');print(json.dumps({k:r.get(k)for k in ['slot','id','method','status','childExitCode','error']}),flush=True)
(out/'report.json').write_text(json.dumps({'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'boundary':'Two pure-evaluation processes; all rows/failures/timeouts retained. No timed training overlap or absence-of-attack pass.'},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['childExitCode']==0 and r['status']=='evaluated'for r in rows)else 1)

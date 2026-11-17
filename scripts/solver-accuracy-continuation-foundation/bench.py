from pathlib import Path
import hashlib,json,os,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((protocol/'manifest.json').read_text(encoding='utf8'));cases=json.loads((protocol/'cases.json').read_text(encoding='utf8'));rows=[];started=time.monotonic()
for slot,c in enumerate(cases):
 target=out/f'slot-{slot:03d}';command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-continuation-foundation/slot.ts'),str(protocol),str(slot),str(target)];record={'slot':slot,'command':command,'id':c['id'],'method':c['method'],'hidden':True};t=time.monotonic()
 with open(out/f'slot-{slot:03d}.stdout','wb') as stdout,open(out/f'slot-{slot:03d}.stderr','wb') as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:p.wait(timeout=m['limits']['childTimeoutSeconds'])
  except subprocess.TimeoutExpired:p.kill();p.wait();record['timeout']=True
 record.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-t)
 result=target/'result.json'
 if result.exists():record.update(json.loads(result.read_text(encoding='utf8')))
 else:record.update(status='resource-or-process-failure',gateStatus='unresolved',grade=None)
 rows.append(record);(out/'partial-report.json').write_text(json.dumps({'results':rows},indent=2),encoding='utf8');print(json.dumps({k:record.get(k) for k in ['slot','id','method','status','gateStatus','childExitCode','elapsedSeconds']}),flush=True)
report={'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':sha(protocol/'manifest.json'),'boundary':'Every frozen slot retained including resource/timeout/failed rows. Deviations establish only lower bounds; no accuracy pass from missing detected gain. Exposed broad development, not unseen acceptance.'};(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
sys.exit(0 if all(r['childExitCode']==0 and r['status']=='evaluated' for r in rows) else 1)

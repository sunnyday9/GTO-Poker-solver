"""Lookup-only complete finite replays, after training groups are terminal."""
from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();group=int(sys.argv[3]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');jobs=[j for j in read(protocol/'jobs.json')if j['job']//10==group];assert len(jobs)==10
for g in range(6):
 base=Path('output/solver-accuracy-direct-response')/f'group-{g}-v1';assert(base/'receipt.json').is_file()
 terminal=read(base/'artifacts/report.json');assert terminal['group']==g and terminal['terminal']==terminal['planned']==10 and terminal['protocolSha256']==hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest()
 assert {r['job']for r in terminal['records']}==set(range(10*g,10*g+10))
records=[]
for job in jobs:
 source=Path('output/solver-accuracy-direct-response')/f'group-{group}-v1/artifacts'/f"job-{job['job']:03}"/'artifacts';target=out/f"job-{job['job']:03}";target.mkdir();report=source/'report.json'
 original_receipt=read(source.parent/'receipt.json');assert original_receipt['status']in ['terminal','hard-timeout'] and original_receipt['job']==job['job']
 if not report.is_file():records.append({'job':job['job'],'status':'not-measured','reason':'original report absent'});continue
 command=['node','--max-old-space-size=1536','--import','tsx','scripts/solver-accuracy-direct-response/replay-v3.ts',str(protocol),str(source),str(target/'artifacts')];start=time.monotonic();record={'job':job['job'],'command':command}
 with (target/'stdout.txt').open('wb')as stdout,(target/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:record['exitCode']=p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait();record.update(exitCode=p.returncode,hardTimeout=True)
 record['processElapsedSeconds']=time.monotonic()-start;result=target/'artifacts/report.json';record['reportedStatus']=read(result)['status']if result.is_file()else None
 record['status']=record['reportedStatus']if record['exitCode']==0 and not record.get('hardTimeout') and record['reportedStatus']in ['passed','not-measured']else'error';(target/'receipt.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf8');records.append(record)
 print(json.dumps({'job':job['job'],'status':record['status'],'exitCode':record['exitCode']}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':10,'records':records,'protocolSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest()},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['status']in ['passed','not-measured']for r in records)else 1)

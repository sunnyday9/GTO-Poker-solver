"""Lookup-only complete finite replays, after training groups are terminal."""
from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();group=int(sys.argv[3]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');jobs=[j for j in read(protocol/'jobs.json')if j['job']//10==group];assert len(jobs)==10
records=[]
for job in jobs:
 source=Path('output/solver-accuracy-direct-response')/f'group-{group}-v1/artifacts'/f"job-{job['job']:03}"/'artifacts';target=out/f"job-{job['job']:03}";target.mkdir();report=source/'report.json'
 if not report.is_file():records.append({'job':job['job'],'status':'not-measured','reason':'original report absent'});continue
 command=['node','--max-old-space-size=1536','--import','tsx','scripts/solver-accuracy-direct-response/replay-v2.ts',str(protocol),str(source),str(target/'artifacts')];start=time.monotonic();record={'job':job['job'],'command':command}
 with (target/'stdout.txt').open('wb')as stdout,(target/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:record['exitCode']=p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait();record.update(exitCode=p.returncode,hardTimeout=True)
 record['processElapsedSeconds']=time.monotonic()-start;result=target/'artifacts/report.json';record['status']=read(result)['status']if result.is_file()else'error';(target/'receipt.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf8');records.append(record)
 print(json.dumps({'job':job['job'],'status':record['status'],'exitCode':record['exitCode']}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':10,'records':records,'protocolSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest()},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['status']in ['passed','not-measured']for r in records)else 1)

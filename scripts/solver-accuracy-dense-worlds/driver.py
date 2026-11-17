"""Sequential fixed-denominator hidden trajectories; no timeout restarts."""
from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();group=int(sys.argv[3]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');jobs=[j for j in read(protocol/'jobs.json')if j['job']//8==group];assert len(jobs)==8
records=[]
for j in jobs:
 target=out/f"job-{j['job']:03}";target.mkdir();command=['node','--max-old-space-size=1536','--import','tsx','scripts/solver-accuracy-dense-worlds/job-v2.ts',str(protocol),str(j['job']),str(target/'artifacts')];record={'job':j['job'],'command':command,'status':'running'};start=time.monotonic()
 with(target/'stdout.txt').open('wb')as stdout,(target/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW);record['pid']=p.pid
  try:record.update(exitCode=p.wait(timeout=m['hardTimeoutSeconds']),status='terminal')
  except subprocess.TimeoutExpired:p.kill();p.wait();record.update(exitCode=p.returncode,status='hard-timeout')
 record['processElapsedSeconds']=time.monotonic()-start;report=target/'artifacts/report.json';record['jobReportPresent']=report.is_file()
 if report.is_file():r=read(report);record.update(resultStatus=r['status'],points=len(r['points']),trainingMs=r['trainingMs'])
 (target/'receipt.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf8');records.append(record);print(json.dumps({'group':group,'job':j['job'],'completed':len(records),'planned':8,'status':record.get('resultStatus',record['status'])}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':8,'terminal':len(records),'records':records,'protocolSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest()},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['exitCode']==0 for r in records)else 1)

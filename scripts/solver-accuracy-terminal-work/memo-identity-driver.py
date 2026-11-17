from pathlib import Path
import json,subprocess,sys,time,hashlib
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();group=int(sys.argv[3]);assert not out.exists();out.mkdir(parents=True);m=json.loads((protocol/'manifest.json').read_text());jobs=[j for j in json.loads((protocol/'jobs.json').read_text())if j['job']//8==group];assert len(jobs)==8;records=[]
for job in jobs:
 i=job['job'];d=out/f'job-{i:03}';d.mkdir();command=['node',f"--max-old-space-size={m['nodeHeapMiB']}",'--import','tsx','scripts/solver-accuracy-terminal-work/memo-identity-work.ts',str(protocol),str(i),str(d/'artifacts')];receipt={'job':i,'command':command,'status':'running'};start=time.monotonic()
 with(d/'stdout.txt').open('wb')as stdout,(d/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW);receipt['pid']=p.pid
  try:code=p.wait(timeout=m['hardTimeoutSeconds']);receipt['status']='terminal'
  except subprocess.TimeoutExpired:p.kill();p.wait();code=p.returncode;receipt['status']='hard-timeout'
 receipt.update(exitCode=code,processElapsedSeconds=time.monotonic()-start);(d/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');r=d/'artifacts/report.json';record={'job':i,'exitCode':code,'processStatus':receipt['status'],'reportPresent':r.is_file()}
 if r.is_file():record['resultStatus']=json.loads(r.read_text())['status']
 records.append(record);print(json.dumps({'job':i,'completed':len(records),'planned':8,'exitCode':code}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':8,'terminal':len(records),'records':records,'protocolSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest()},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['exitCode']==0 for r in records)else 1)

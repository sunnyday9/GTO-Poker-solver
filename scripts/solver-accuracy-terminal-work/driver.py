"""Run the entire fixed-work profile denominator, retaining failures."""
from pathlib import Path
import json,subprocess,sys,time,hashlib
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True);m=json.loads((protocol/'manifest.json').read_text());records=[]
for i in range(m['cases']):
 d=out/f'case-{i:03}';d.mkdir();command=['node',f"--max-old-space-size={m['nodeHeapMiB']}",'--import','tsx','scripts/solver-accuracy-terminal-work/profile.ts',str(protocol),str(i),str(d/'artifacts')];receipt={'case':i,'command':command,'status':'running'};start=time.monotonic()
 with(d/'stdout.txt').open('wb')as stdout,(d/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW);receipt['pid']=p.pid
  try:code=p.wait(timeout=m['hardTimeoutSeconds']);receipt['status']='terminal'
  except subprocess.TimeoutExpired:p.kill();p.wait();code=p.returncode;receipt['status']='hard-timeout'
 receipt.update(exitCode=code,processElapsedSeconds=time.monotonic()-start);(d/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');report=d/'artifacts/report.json';record={'case':i,'processStatus':receipt['status'],'exitCode':code,'reportPresent':report.is_file()}
 if report.is_file():r=json.loads(report.read_text());record.update(resultStatus=r['status'],successfulEpisodes=r['profile']['successfulEpisodes'])
 records.append(record);print(json.dumps({'case':i,'completed':len(records),'planned':m['cases'],'exitCode':code}),flush=True)
(out/'report.json').write_text(json.dumps({'planned':m['cases'],'terminal':len(records),'records':records,'protocolSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'qualityCasesAdded':0},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['exitCode']==0 for r in records)else 1)

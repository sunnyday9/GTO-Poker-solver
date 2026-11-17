"""Replay final average/current points after every training group is terminal."""
from pathlib import Path
import hashlib,json,subprocess,sys,time
from postprocess import replay_state,verify_protocol
root=Path('output/solver-accuracy-dense-worlds');protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();group=int(sys.argv[3]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();m=read(protocol/'manifest.json');all_jobs=read(protocol/'jobs.json');jobs=[j for j in all_jobs if j['job']//8==group];assert len(jobs)==8
verify_protocol(protocol)
for g in range(7):
 base=root/f'group-{g}-v1';assert(base/'receipt.json').is_file();r=read(base/'artifacts/report.json');assert r['group']==g and r['planned']==r['terminal']==8 and r['protocolSha256']==sha(protocol/'manifest.json')and{v['job']for v in r['records']}==set(range(g*8,g*8+8))
records=[]
for job in jobs:
 i=job['job'];original=root/f'group-{group}-v1/artifacts'/f'job-{i:03}';receipt=read(original/'receipt.json');assert receipt['status']in['terminal','hard-timeout']
 destination=root/f'replay-job-{i:03}-v1';record={'job':i}
 if destination.exists():
  record.update(replay_state(destination,protocol,original/'artifacts',i));record['reused']=True;records.append(record);continue
 if not(original/'artifacts/report.json').is_file():record.update(status='not-measured',reason='Original report absent');records.append(record);continue
 destination.mkdir();command=['node','--max-old-space-size=1536','--import','tsx','scripts/solver-accuracy-dense-worlds/replay.ts',str(protocol),str(original/'artifacts'),str(destination/'artifacts')];start=time.monotonic();child={'job':i,'command':command,'status':'running'}
 with(destination/'stdout.txt').open('wb')as stdout,(destination/'stderr.txt').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW);child['pid']=p.pid
  try:code=p.wait(timeout=m['hardTimeoutSeconds']);child['status']='terminal'
  except subprocess.TimeoutExpired:p.kill();p.wait();code=p.returncode;child['status']='hard-timeout'
 child.update(exitCode=code,processElapsedSeconds=time.monotonic()-start);(destination/'receipt.json').write_text(json.dumps(child,indent=2)+'\n',encoding='utf8')
 record.update(exitCode=code,processElapsedSeconds=child['processElapsedSeconds']);record.update(replay_state(destination,protocol,original/'artifacts',i))
 records.append(record);print(json.dumps({'job':i,'status':record['status'],'completed':len(records),'planned':8}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':8,'records':records,'protocolSha256':sha(protocol/'manifest.json')},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['status']in['passed','not-measured']for r in records)else 1)

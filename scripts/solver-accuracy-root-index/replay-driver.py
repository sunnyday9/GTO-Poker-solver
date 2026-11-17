from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path('output/solver-accuracy-root-index/matrix-v1').resolve();start=int(sys.argv[1]);stop=int(sys.argv[2]);out=Path(sys.argv[3]).resolve();assert not out.exists();out.mkdir(parents=True)
cases=json.loads((protocol/'cases.json').read_text(encoding='utf8'));assert 0<=start<stop<=len(cases)and stop-start<=12
checks=[];jobs=[];began=time.monotonic()
for slot in range(start,stop):
 t=time.monotonic();remaining=1500-(t-began);directory=out/f'slot-{slot:03d}';code=None
 if remaining<5:jobs.append({'slot':slot,'exitCode':None,'status':'driver-budget-not-run'})
 else:
  command=['node','--max-old-space-size=2048','--import','tsx','scripts/solver-accuracy-root-index/replay.ts',str(protocol),str(slot),str(directory)]
  with(out/f'slot-{slot:03d}.stdout').open('wb')as stdout,(out/f'slot-{slot:03d}.stderr').open('wb')as stderr:
   p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=min(120,max(1,remaining-3)))
   except subprocess.TimeoutExpired:p.kill();p.wait()
  code=p.returncode;jobs.append({'slot':slot,'exitCode':code,'elapsedSeconds':time.monotonic()-t})
 if(directory/'report.json').exists():checks.extend(json.loads((directory/'report.json').read_text(encoding='utf8'))['checks'])
 else:checks.extend({'slot':slot,'output':mode,'status':'replay-process-failure'}for mode in ['average','current'])
 (out/'partial-report.json').write_text(json.dumps({'jobs':jobs,'checks':checks},indent=2),encoding='utf8');print(json.dumps(jobs[-1]),flush=True)
assert len(checks)==2*(stop-start)
report={'start':start,'stop':stop,'planned':2*(stop-start),'measured':sum(c['status']=='passed'for c in checks),'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'checks':checks,'jobs':jobs,'boundary':'Bounded12job replay group, total1500s/child120s, retained every planned output.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');sys.exit(0 if all(j['exitCode']==0 for j in jobs)and all(c['status']in ['passed','not-measured']for c in checks)else 1)

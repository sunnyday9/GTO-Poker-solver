from pathlib import Path
import json, subprocess, sys, time
protocol=Path('output/solver-accuracy-deferred-allocation/matrix-v1').resolve()
out=Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(parents=True)
cases=json.loads((protocol/'cases.json').read_text(encoding='utf8'));checks=[];jobs=[]
for slot,c in enumerate(cases):
 t=time.monotonic();directory=out/f'slot-{slot:03d}'
 command=['node','--max-old-space-size=2048','--import','tsx','scripts/solver-accuracy-deferred-allocation/replay.ts',str(protocol),str(slot),str(directory)]
 with (out/f'slot-{slot:03d}.stdout').open('wb')as stdout,(out/f'slot-{slot:03d}.stderr').open('wb')as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait()
 jobs.append({'slot':slot,'exitCode':p.returncode,'elapsedSeconds':time.monotonic()-t})
 if(directory/'report.json').exists():checks.extend(json.loads((directory/'report.json').read_text(encoding='utf8'))['checks'])
 else:checks.extend({'slot':slot,'output':mode,'status':'replay-process-failure'}for mode in ['average','current'])
 (out/'partial-report.json').write_text(json.dumps({'jobs':jobs,'checks':checks},indent=2),encoding='utf8')
 print(json.dumps(jobs[-1]),flush=True)
assert len(checks)==80
report={'planned':80,'measured':sum(c['status']=='passed'for c in checks),'checks':checks,'jobs':jobs,'boundary':'All profiles retained. Uncached256row lookup-only payoff-byte replay per measured profile. Menu compressed archives hash checked separately, no sampler resume or strategy-quality certificate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
sys.exit(0 if all(j['exitCode']==0 for j in jobs)and all(c['status']in ['passed','not-measured']for c in checks)else 1)

from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True)
manifest=json.loads((protocol/'manifest.json').read_text());cases=json.loads((protocol/'cases.json').read_text());results=[]
for slot,c in enumerate(cases):
 target=out/('slot-'+str(slot));command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-continuations/selector-bench-slot.ts'),str(protocol),str(slot),str(target)]
 started=time.monotonic()
 with (out/('slot-'+str(slot)+'-stdout.txt')).open('wb') as stdout,(out/('slot-'+str(slot)+'-stderr.txt')).open('wb') as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait();code=p.returncode
 receipt={'slot':slot,'id':c['fixture']['id'],'method':c['method'],'command':command,'pid':p.pid,'exitCode':code,'elapsedSeconds':time.monotonic()-started,'windowsHidden':True}
 (out/('slot-'+str(slot)+'-receipt.json')).write_text(json.dumps(receipt,indent=2))
 result=json.loads((target/'result.json').read_text()) if (target/'result.json').exists() else {'id':c['fixture']['id'],'method':c['method'],'status':'missing-result','grade':None}
 result.pop('root',None);result['childExitCode']=code;results.append(result)
 print(json.dumps({'slot':slot,'id':c['fixture']['id'],'method':c['method'],'exitCode':code,'phase':result.get('diagnostics',{}).get('phase'),'grade':result.get('grade')}),flush=True)
report={'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'expected':len(cases),'results':results,'boundary':manifest['boundary']}
(out/'report.json').write_text(json.dumps(report,indent=2));sys.exit(0 if all(r['childExitCode']==0 for r in results) else 1)

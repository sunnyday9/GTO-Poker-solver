from pathlib import Path
import ctypes,json,os,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();entry=sys.argv[2];out=Path(sys.argv[3]).resolve();assert not out.exists();out.mkdir(parents=True);cases=json.loads((protocol/'cases.json').read_text());rows=[]
if os.name=='nt':ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000)
for slot,c in enumerate(cases):
 dest=out/f'slot-{slot}';dest.mkdir();command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-exact-menu'/entry),str(protocol),str(slot),str(dest/'artifacts')];started=time.monotonic()
 with open(dest/'stdout.txt','wb') as stdout,open(dest/'stderr.txt','wb') as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=p.wait(timeout=120)
  except subprocess.TimeoutExpired:p.kill();p.wait();code=p.returncode
 receipt={'slot':slot,'pid':p.pid,'command':command,'exitCode':code,'elapsedSeconds':time.monotonic()-started,'windowsHidden':True,'ownerDataUsed':False};(dest/'receipt.json').write_text(json.dumps(receipt,indent=2))
 result=dest/'artifacts/result.json';row=json.loads(result.read_text()) if result.exists() else {'id':c['id'],'status':'missing-result','grade':None}
 row['slot']=slot;row['childExitCode']=code;rows.append(row);print(json.dumps({'slot':slot,'status':row['status'],'id':row['id'],'maxMs':c['maxMs'],'gainFraction':max(row['evaluation']['gains'])/row['scale'] if 'evaluation'in row else None,'rounds':[max(r['evaluation']['gains'])/r['scale'] for r in row.get('rounds',[]) if 'evaluation'in r],'error':row.get('error')}),flush=True)
(out/'report.json').write_text(json.dumps({'results':rows,'boundary':'Exposed finite river feedback development only; original-game gates retained. Fresh hidden process per slot, no owner data.'},indent=2)+'\n')
sys.exit(0 if all(r['childExitCode']==0 for r in rows) else 1)

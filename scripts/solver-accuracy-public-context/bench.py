from pathlib import Path
import hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');pk=read(Path(m['requiredRuleReport']));assert pk['counts']=={'matched':12};q=read(Path('output/solver-accuracy-public-context/rules-export-v1/artifacts/manifest.json'));assert q['protocolSha256']==hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest();started=time.monotonic();rows=[]
for slot,c in enumerate(cases):
 target=out/f'slot-{slot:03d}';remaining=m['limits']['driverTotalSeconds']-(time.monotonic()-started);record={'slot':slot,'id':c['id'],'method':c['method'],'cohort':c['cohort'],'budgetKind':c['budgetKind'],'seed':c['seed'],'grade':None}
 if remaining<5:record.update(status='driver-resource-budget-not-run',childExitCode=None)
 else:
  command=['node','--max-old-space-size=2048','--import','tsx',str(protocol/'source/scripts/solver-accuracy-public-context/slot.ts'),str(protocol),str(slot),str(target)];t=time.monotonic();record['command']=command
  with open(out/f'slot-{slot:03d}.stdout','wb')as stdout,open(out/f'slot-{slot:03d}.stderr','wb')as stderr:
   p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
   try:p.wait(timeout=min(m['limits']['childTimeoutSeconds'],max(1,remaining-3)))
   except subprocess.TimeoutExpired:p.kill();p.wait();record['timeout']=True
  record.update(childExitCode=p.returncode,elapsedSeconds=time.monotonic()-t)
  if(target/'result.json').exists():record.update(read(target/'result.json'))
  else:record['status']='resource-or-process-failure'
 rows.append(record);(out/'partial-report.json').write_text(json.dumps({'results':rows},indent=2),encoding='utf8');print(json.dumps({k:record.get(k)for k in ['slot','id','method','budgetKind','status','childExitCode','error']}),flush=True)
(out/'report.json').write_text(json.dumps({'results':rows,'elapsedSeconds':time.monotonic()-started,'manifestSha256':hashlib.sha256((protocol/'manifest.json').read_bytes()).hexdigest(),'boundary':'Every frozen slot/resource/timeout/unstarted row retained. No absence-of-attack pass.'},indent=2)+'\n',encoding='utf8');sys.exit(0 if all(r['childExitCode']==0 and r['status']=='evaluated'for r in rows)else 1)

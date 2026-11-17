"""Sequential hidden jobs with external hard timeouts and retained partial files."""
from pathlib import Path
import ctypes,hashlib,json,subprocess,sys,time
protocol=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));m=read(protocol/'manifest.json');all_jobs=read(protocol/'jobs.json');group=int(sys.argv[3]);jobs=[j for j in all_jobs if j['job']//10==group];assert jobs and len(jobs)<=10
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for name,h in m['sourceHashes'].items():assert sha(Path(name))==h
for name,h in m['inputs'].items():assert sha(protocol/name)==h
if sys.platform=='win32':ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000)
records=[]
for job in jobs:
 target=out/f"job-{job['job']:03}";target.mkdir();command=['node','--max-old-space-size=1536','--import','tsx','scripts/solver-accuracy-direct-response/job-v2.ts',str(protocol),str(job['job']),str(target/'artifacts')]
 start=time.monotonic();record={'job':job['job'],'command':command,'hardTimeoutSeconds':m['hardTimeoutSeconds'],'status':'running'}
 with (target/'stdout.txt').open('wb') as stdout,(target/'stderr.txt').open('wb') as stderr:
  p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW if sys.platform=='win32' else 0)
  record['pid']=p.pid
  try:record.update(exitCode=p.wait(timeout=m['hardTimeoutSeconds']),status='terminal')
  except subprocess.TimeoutExpired:p.kill();p.wait();record.update(exitCode=p.returncode,status='hard-timeout')
 record['processElapsedSeconds']=time.monotonic()-start
 report=target/'artifacts/report.json';record['jobReportPresent']=report.is_file()
 if report.is_file():r=read(report);record.update(resultStatus=r['status'],gains=r['gains'],rounds=len(r['rounds']),budgetQualifiedCandidate=r['budgetQualifiedCandidate'])
 (target/'receipt.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf8');records.append(record)
 print(json.dumps({'completedJobs':len(records),'planned':len(jobs),'job':job['job'],'status':record.get('resultStatus',record['status']),'elapsedSeconds':record['processElapsedSeconds']}),flush=True)
(out/'report.json').write_text(json.dumps({'group':group,'planned':len(jobs),'allPlanned':len(all_jobs),'terminal':len(records),'records':records,'protocolSha256':sha(protocol/'manifest.json'),'broadGrade':None,'ordinaryPracticeCellsUngraded':64},indent=2)+'\n',encoding='utf8')
sys.exit(0 if all(r['exitCode']==0 for r in records) else 1)

"""Run a noninteractive command, preserving UTF-8-independent raw log bytes."""
from pathlib import Path
import ctypes,hashlib,json,os,subprocess,sys,tempfile,shutil,time
target=Path(sys.argv[1]).resolve();command=sys.argv[2:]
if target.exists():raise RuntimeError('Never overwrite command evidence')
out=Path(tempfile.mkdtemp(prefix='riverlab-accuracy-command-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp'))
command=[str(out/'artifacts') if a=='__OUTPUT__' else a for a in command]
if os.name=='nt':ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000)
started=time.monotonic();receipt={'command':command,'cwd':str(Path.cwd()),'isolatedOutput':str(out),'destination':str(target),'windowsHidden':True,'ownerDataUsed':False}
with open(out/'stdout.txt','wb') as stdout,open(out/'stderr.txt','wb') as stderr:
 p=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
 receipt['pid']=p.pid;print(json.dumps(receipt),flush=True)
 try:receipt['exitCode']=p.wait(timeout=1800)
 except subprocess.TimeoutExpired:p.kill();p.wait();receipt.update(exitCode=p.returncode,status='timeout')
receipt['elapsedSeconds']=time.monotonic()-started
receipt['logs']={p.name:{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in out.iterdir() if p.is_file()}
(out/'receipt.json').write_text(json.dumps(receipt,indent=2),encoding='utf8');shutil.copytree(out,target);print(json.dumps(receipt),flush=True);sys.exit(0 if receipt['exitCode']==0 else 1)

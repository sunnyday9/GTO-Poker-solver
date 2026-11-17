from pathlib import Path
import ctypes,json,subprocess,tempfile,os,shutil,sys,time,hashlib
target=Path(sys.argv[1]).resolve()
if target.exists():raise RuntimeError('Never overwrite profile')
out=Path(tempfile.mkdtemp(prefix='riverlab-broad-profile-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp'))
command=['node','--max-old-space-size=2048','--cpu-prof','--cpu-prof-dir='+str(out),'--import','tsx','scripts/solver-accuracy-broad/bench.ts','baseline',str(out/'artifacts'),'10000']
ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000);start=time.monotonic()
with open(out/'stdout.txt','wb') as stdout,open(out/'stderr.txt','wb') as stderr:
 p=subprocess.Popen(command,stdout=stdout,stderr=stderr,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW);print(json.dumps({'command':command,'pid':p.pid,'output':str(out)}),flush=True);code=p.wait(timeout=600)
(out/'receipt.json').write_text(json.dumps({'command':command,'exitCode':code,'elapsedSeconds':time.monotonic()-start,'entrySha256':hashlib.sha256(Path('scripts/solver-accuracy-broad/bench.ts').read_bytes()).hexdigest(),'windowsHidden':True,'ownerDataUsed':False},indent=2),encoding='utf8');shutil.copytree(out,target);print(json.dumps({'exitCode':code,'target':str(target)}));sys.exit(code)

"""Hidden child with isolated C: handles; preserve and hash-verify all evidence."""
from pathlib import Path
import ctypes,hashlib,json,os,shutil,subprocess,sys,tempfile,time
protocol=Path(sys.argv[1]).resolve();destination=Path(sys.argv[2]).resolve()
if destination.exists():raise RuntimeError('Never overwrite results')
directory=Path(tempfile.mkdtemp(prefix='riverlab-convergence-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp'))
entry_name=sys.argv[3] if len(sys.argv)>3 else 'measure'
entry=protocol/('source/scripts/solver-accuracy-next/'+entry_name+'.ts')
command=['node','--max-old-space-size=2048','--import','tsx',str(entry)]+(['run'] if entry_name=='broader' else [])+[str(protocol),str(directory)]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
receipt={'command':command,'cwd':str(Path.cwd()),'protocol':str(protocol),'manifestSha256':sha(protocol/'manifest.json'),'isolatedOutput':str(directory),'destination':str(destination),'windowsHidden':True,'ownerDataUsed':False,'timeoutSeconds':3600}
if os.name=='nt':ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000)
started=time.monotonic()
with open(directory/'stdout.txt','wb') as stdout,open(directory/'stderr.txt','wb') as stderr:
 process=subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
 receipt['pid']=process.pid
 (directory/'invocation.json').write_text(json.dumps(receipt,indent=2),encoding='utf8')
 print(json.dumps(receipt),flush=True)
 try:receipt['exitCode']=process.wait(timeout=3600)
 except subprocess.TimeoutExpired:process.kill();process.wait();receipt.update(exitCode=process.returncode,status='timeout')
receipt['elapsedSeconds']=time.monotonic()-started
(directory/'receipt.json').write_text(json.dumps(receipt,indent=2),encoding='utf8');shutil.copytree(directory,destination)
for p in directory.rglob('*'):
 if p.is_file() and sha(p)!=sha(destination/p.relative_to(directory)):raise RuntimeError('Copy mismatch')
print(json.dumps(receipt),flush=True);sys.exit(0 if receipt['exitCode']==0 else 1)

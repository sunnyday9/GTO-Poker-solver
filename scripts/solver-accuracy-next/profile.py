"""Optionally wait for the baseline study, then profile fixed completed passes."""
from pathlib import Path
import ctypes,json,os,subprocess,sys,tempfile,shutil
pid=int(sys.argv[1]);destination=Path(sys.argv[2]).resolve()
if destination.exists():raise RuntimeError('Never overwrite profile')
if pid:
 kernel=ctypes.windll.kernel32;kernel.OpenProcess.restype=ctypes.c_void_p
 handle=kernel.OpenProcess(0x00100000,False,pid)
 if handle:
  kernel.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_ulong];kernel.WaitForSingleObject(handle,0xffffffff);kernel.CloseHandle.argtypes=[ctypes.c_void_p];kernel.CloseHandle(handle)
out=Path(tempfile.mkdtemp(prefix='riverlab-cpu-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp'))
cmd=['node','--cpu-prof','--cpu-prof-dir='+str(out),'--import','tsx','scripts/solver-accuracy-next/profile.ts','output/solver-accuracy-next/pilot-v1','64']
with open(out/'stdout.txt','wb') as stdout,open(out/'stderr.txt','wb') as stderr:
 p=subprocess.run(cmd,stdout=stdout,stderr=stderr,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW,timeout=180)
(out/'receipt.json').write_text(json.dumps({'command':cmd,'exitCode':p.returncode,'fixedPasses':64,'headless':True}),encoding='utf8');shutil.copytree(out,destination);print(json.dumps({'output':str(destination),'exitCode':p.returncode}));sys.exit(p.returncode)

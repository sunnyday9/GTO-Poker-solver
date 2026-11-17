"""Complete frozen acceptance and broader strata sequentially after optimization."""
from pathlib import Path
import ctypes,json,subprocess,sys,time
pid=int(sys.argv[1]);kernel=ctypes.windll.kernel32;kernel.OpenProcess.restype=ctypes.c_void_p;handle=kernel.OpenProcess(0x00100000,False,pid)
if handle:
 kernel.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_ulong];kernel.WaitForSingleObject(handle,0xffffffff);kernel.CloseHandle.argtypes=[ctypes.c_void_p];kernel.CloseHandle(handle)
stages=[['python','scripts/solver-accuracy-next/run.py','output/solver-accuracy-next/acceptance-v1','output/solver-accuracy-next/acceptance-results-v1'],['python','scripts/solver-accuracy-next/run.py','output/solver-accuracy-next/broader-v2','output/solver-accuracy-next/broader-results-v2','broader']]
results=[]
for command in stages:
 start=time.monotonic();p=subprocess.run(command,creationflags=subprocess.CREATE_NO_WINDOW);results.append({'command':command,'exitCode':p.returncode,'elapsedSeconds':time.monotonic()-start})
path=Path('output/solver-accuracy-next/study-chain-receipt.json')
if path.exists():raise RuntimeError('Never overwrite chain receipt')
path.write_text(json.dumps(results,indent=2),encoding='utf8');print(json.dumps(results),flush=True)
sys.exit(1 if any(r['exitCode'] for r in results) else 0)

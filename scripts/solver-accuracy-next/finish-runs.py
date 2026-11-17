"""Run paired baseline, then fresh compiled-worker QA without timing competition."""
from pathlib import Path
import ctypes,json,subprocess,sys,time
pid=int(sys.argv[1]);kernel=ctypes.windll.kernel32;kernel.OpenProcess.restype=ctypes.c_void_p;handle=kernel.OpenProcess(0x00100000,False,pid)
if handle:
 kernel.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_ulong];kernel.WaitForSingleObject(handle,0xffffffff);kernel.CloseHandle.argtypes=[ctypes.c_void_p];kernel.CloseHandle(handle)
stages=[['python','scripts/solver-accuracy-next/run.py','output/solver-accuracy-next/acceptance-baseline-v1','output/solver-accuracy-next/acceptance-baseline-results-v1'],['python','scripts/solver-accuracy-next/hidden-command.py','output/solver-accuracy-next/browser-qa-v1','node','scripts/solver-accuracy-next/browser-qa.mjs','__OUTPUT__'],['python','scripts/solver-accuracy-next/hidden-command.py','output/solver-accuracy-next/practice-hands-v1','node','--import','tsx','scripts/solver-accuracy-next/practice-hands.ts','__OUTPUT__']]
results=[]
for command in stages:
 start=time.monotonic();p=subprocess.run(command,creationflags=subprocess.CREATE_NO_WINDOW);results.append({'command':command,'exitCode':p.returncode,'elapsedSeconds':time.monotonic()-start})
path=Path('output/solver-accuracy-next/finish-runs-receipt.json')
if path.exists():raise RuntimeError('Never overwrite finish receipt')
path.write_text(json.dumps(results,indent=2),encoding='utf8');print(json.dumps(results),flush=True);sys.exit(1 if any(r['exitCode'] for r in results) else 0)

from pathlib import Path
import ctypes,json,subprocess,sys,time
pid=int(sys.argv[1]);kernel=ctypes.windll.kernel32;kernel.OpenProcess.restype=ctypes.c_void_p;handle=kernel.OpenProcess(0x00100000,False,pid)
if handle:
 kernel.WaitForSingleObject.argtypes=[ctypes.c_void_p,ctypes.c_ulong];kernel.WaitForSingleObject(handle,0xffffffff);kernel.CloseHandle.argtypes=[ctypes.c_void_p];kernel.CloseHandle(handle)
check=Path('output/solver-accuracy-texas/check-v1/receipt.json')
if not check.exists() or json.loads(check.read_text())['exitCode']!=0:raise RuntimeError('Build/check required before compiled QA')
results=[]
for name,entry in [('browser-qa-v1','browser-qa.mjs'),('compiled-external-v1','compiled-external.ts'),('practice-hands-v1','practice-hands.ts'),('practice-streets-v1','practice-streets.ts'),('practice-preflop-v1','practice-preflop.ts')]:
 command=['python','scripts/solver-accuracy-next/hidden-command.py','output/solver-accuracy-texas/'+name,'node']+(['--import','tsx'] if entry.endswith('.ts') else [])+['scripts/solver-accuracy-texas/'+entry,'__OUTPUT__'];start=time.monotonic();p=subprocess.run(command,creationflags=subprocess.CREATE_NO_WINDOW);results.append({'command':command,'exitCode':p.returncode,'elapsedSeconds':time.monotonic()-start})
out=Path('output/solver-accuracy-texas/finish-runs-receipt.json')
if out.exists():raise RuntimeError('Never overwrite chain receipt')
out.write_text(json.dumps(results,indent=2),encoding='utf8');print(json.dumps(results),flush=True);sys.exit(1 if any(r['exitCode'] for r in results) else 0)

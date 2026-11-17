from pathlib import Path
import ctypes,hashlib,json,os,subprocess,sys,tempfile,time,urllib.request,shutil
target=Path('output/solver-accuracy-broad/oracle-install-v1').resolve()
if target.exists():raise RuntimeError('Never overwrite oracle installation evidence')
out=Path(tempfile.mkdtemp(prefix='riverlab-broad-oracle-',dir=Path(os.environ['LOCALAPPDATA'])/'Temp'));runtime=out/'runtime'
url='https://files.pythonhosted.org/packages/74/93/9cb7a613a71fed7f50ab13c625e29ba297e9d48500477ec8e5c0e50536a7/open_spiel-2.0.2-cp312-cp312-win_amd64.whl';expected='4f8829868ba06563d53ce6bdc8fe6ff629fffa0a036cf7685a563c3a7e8f28ba'
wheel=out/'open_spiel-2.0.2-cp312-cp312-win_amd64.whl'
with urllib.request.urlopen(url,timeout=120) as response:wheel.write_bytes(response.read())
if hashlib.sha256(wheel.read_bytes()).hexdigest()!=expected:raise RuntimeError('Official oracle wheel digest mismatch')
command=[sys.executable,'-m','pip','install','--disable-pip-version-check','--no-warn-script-location','--only-binary=:all:','--target',str(runtime),str(wheel)]
ctypes.windll.kernel32.SetErrorMode(0x0001|0x0002|0x8000);started=time.monotonic()
with open(out/'stdout.txt','wb') as stdout,open(out/'stderr.txt','wb') as stderr:
 p=subprocess.Popen(command,stdout=stdout,stderr=stderr,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW);print(json.dumps({'pid':p.pid,'runtime':str(runtime),'command':command}),flush=True);code=p.wait(timeout=600)
receipt={'command':command,'runtime':str(runtime),'wheelUrl':url,'wheelSha256':expected,'exitCode':code,'elapsedSeconds':time.monotonic()-started,'windowsHidden':True,'ownerDataUsed':False,'projectDependenciesChanged':False}
target.mkdir(parents=True)
for name in ['stdout.txt','stderr.txt']:shutil.copyfile(out/name,target/name)
(target/'receipt.json').write_text(json.dumps(receipt,indent=2),encoding='utf8');print(json.dumps(receipt),flush=True);sys.exit(code)

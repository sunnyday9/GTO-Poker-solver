from pathlib import Path
import subprocess,sys
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
commands=[['node','--import','tsx','scripts/solver-accuracy-broad/export-v5-oracle.ts',str(out/'export')],['python','scripts/solver-accuracy-broad/check-oracle.py',str(out/'export'),str(out/'crosscheck')]]
for command in commands:
 result=subprocess.run(command,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
 if result.returncode:sys.exit(result.returncode)

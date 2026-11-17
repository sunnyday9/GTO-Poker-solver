from pathlib import Path
import subprocess,sys
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
for command in [['node','--import','tsx','scripts/solver-accuracy-rules-replay/export-oracle.ts',str(out/'export')],['python','scripts/solver-accuracy-broad/check-oracle.py',str(out/'export'),str(out/'crosscheck')]]:
 r=subprocess.run(command,stdin=subprocess.DEVNULL,stdout=sys.stdout,stderr=sys.stderr,creationflags=subprocess.CREATE_NO_WINDOW)
 if r.returncode:sys.exit(r.returncode)

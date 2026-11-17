import subprocess,sys
commands=[['cmd','/d','/c','npm','run','test','--','--maxWorkers=2'],['cmd','/d','/c','npm','run','build']]
for command in commands:
 r=subprocess.run(command,stdin=subprocess.DEVNULL,stdout=sys.stdout,stderr=sys.stderr,creationflags=subprocess.CREATE_NO_WINDOW)
 if r.returncode:sys.exit(r.returncode)

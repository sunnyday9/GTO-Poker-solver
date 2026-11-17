"""Run frozen repair validation with isolated C: log/result handles."""
from pathlib import Path
import ctypes
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

protocol = Path(sys.argv[1]).resolve()
destination = Path(sys.argv[2]).resolve()
if destination.exists():
    raise RuntimeError('Never overwrite validation results')
directory = Path(tempfile.mkdtemp(prefix='riverlab-repair-validation-', dir=Path(os.environ['LOCALAPPDATA']) / 'Temp'))
entry = protocol / 'source/scripts/texas-repair/run-validation.ts'
command = ['node', '--max-old-space-size=1536', '--import', 'tsx', str(entry), str(protocol), str(directory)]
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
receipt = {'schema': 'texas-repair-validation-invocation.v1', 'command': command, 'cwd': str(Path.cwd()), 'isolatedOutput': str(directory), 'destination': str(destination), 'startedAtUnix': time.time(), 'windowsHidden': True, 'ownerDataUsed': False, 'entrySha256': sha(entry), 'manifestSha256': sha(protocol / 'manifest.json'), 'timeoutSeconds': 1800}
if os.name == 'nt':
    ctypes.windll.kernel32.SetErrorMode(0x0001 | 0x0002 | 0x8000)
started = time.monotonic()
with open(directory / 'stdout.txt', 'wb') as stdout, open(directory / 'stderr.txt', 'wb') as stderr:
    process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
    receipt['pid'] = process.pid
    try:
        receipt['exitCode'] = process.wait(timeout=1800)
        receipt['status'] = 'completed' if process.returncode == 0 else 'execution-failure'
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()
        receipt.update(exitCode=process.returncode, status='evaluation-resource-exit')
receipt['elapsedSeconds'] = time.monotonic() - started
for name in ['stdout.txt', 'stderr.txt', 'report.json']:
    p = directory / name
    if p.exists():
        receipt[name] = {'sha256': sha(p), 'bytes': p.stat().st_size}
(directory / 'receipt.json').write_text(json.dumps(receipt, indent=2))
shutil.copytree(directory, destination)
for p in directory.rglob('*'):
    if p.is_file() and sha(p) != sha(destination / p.relative_to(directory)):
        raise RuntimeError('Copied validation artifact differs')
print(json.dumps(receipt))
sys.exit(0 if receipt['exitCode'] == 0 else 1)

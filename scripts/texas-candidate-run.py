"""Record a frozen shared-engine benchmark invocation, without a window."""
import ctypes
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import time

directory = Path(sys.argv[1]).resolve()
target = directory / 'source/scripts/texas-benchmark/compare.ts'
receipt_path = directory / 'comparison.receipt.json'
if receipt_path.exists() or (directory / 'comparison.stdout.txt').exists():
    raise RuntimeError('Never overwrite an existing candidate invocation')
if os.name == 'nt':
    ctypes.windll.kernel32.SetErrorMode(0x0001 | 0x0002 | 0x8000)
command = ['node', '--max-old-space-size=1536', '--import', 'tsx', str(target), str(directory)]
started = time.monotonic()
receipt = {'schema': 'texas-candidate-invocation.v1', 'command': command,
           'cwd': str(Path.cwd()), 'startedAtUnix': time.time(),
           'windowsHidden': True, 'ownerInputsUsed': False,
           'concurrentSingleThreadBenchmarkProcesses': 2,
           'timingBoundary': 'Actual wall-time limits under concurrent host load; no isolated throughput claim.',
           'entrySha256': hashlib.sha256(target.read_bytes()).hexdigest(),
           'manifestSha256': hashlib.sha256((directory / 'manifest.json').read_bytes()).hexdigest()}
with open(directory / 'comparison.stdout.txt', 'wb') as stdout, open(directory / 'comparison.stderr.txt', 'wb') as stderr:
    process = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                               creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
    receipt['pid'] = process.pid
    try:
        receipt['exitCode'] = process.wait(timeout=3600)
        receipt['status'] = 'completed' if process.returncode == 0 else 'execution-failure'
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()
        receipt.update(exitCode=process.returncode, status='evaluation-resource-exit')
receipt['elapsedSeconds'] = time.monotonic() - started
for name in ['comparison.stdout.txt', 'comparison.stderr.txt', 'report.json']:
    p = directory / name
    if p.exists():
        receipt[name] = {'sha256': hashlib.sha256(p.read_bytes()).hexdigest(), 'bytes': p.stat().st_size}
receipt_path.write_text(json.dumps(receipt, indent=2))
print(json.dumps(receipt))

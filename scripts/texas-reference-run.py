"""Run an authored TexasSolver console input without creating a window.

This is an external-reference harness, never the production solver. Inputs,
stdout, stderr and binary/resource identities are preserved per invocation.
"""
import argparse
import ctypes
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time


def sha(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def run(directory, timeout=90):
    root = Path(__file__).resolve().parents[1]
    binary_root = root / 'output/texas-solver-benchmark/bootstrap/windows-v0.2.0/TexasSolver-v0.2.0-Windows'
    binary = binary_root / 'console_solver.exe'
    resources = binary_root / 'resources'
    directory = Path(directory).resolve()
    input_path = directory / 'input.txt'
    receipt_path = directory / 'receipt.json'
    if receipt_path.exists() or (directory / 'stdout.txt').exists():
        raise RuntimeError('Never overwrite an existing reference run')
    # Error-mode flags are inherited; suppress OS fault/open-file dialogs too.
    if os.name == 'nt':
        ctypes.windll.kernel32.SetErrorMode(0x0001 | 0x0002 | 0x8000)
    command = [str(binary), '-i', str(input_path), '-r', str(resources), '-m', 'holdem']
    receipt = {'schema': 'riverlab.texas-reference-run.v1', 'command': command,
               'binarySha256': sha(binary), 'resourceSha256': sha(resources / 'compairer/card5_dic_sorted.txt'),
               'inputSha256': sha(input_path), 'timeoutSeconds': timeout,
               'cwd': str(directory), 'startedAtUnix': time.time(), 'windowsHidden': True,
               'ownerInputsUsed': False, 'source': 'official TexasSolver v0.2.0 Windows console release'}
    started = time.monotonic()
    with open(directory / 'stdout.txt', 'wb') as stdout, open(directory / 'stderr.txt', 'wb') as stderr:
        process = subprocess.Popen(command, cwd=directory, stdin=subprocess.DEVNULL,
                                   stdout=stdout, stderr=stderr,
                                   env={**os.environ, 'OMP_NUM_THREADS': '1'},
                                   creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        receipt['pid'] = process.pid
        try:
            receipt['exitCode'] = process.wait(timeout=timeout)
            receipt['status'] = 'completed' if process.returncode == 0 else 'process-failure'
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
            receipt.update(status='reference-resource-exit', exitCode=process.returncode)
    receipt['elapsedSeconds'] = time.monotonic() - started
    for name in ['stdout.txt', 'stderr.txt'] + [p.name for p in directory.glob('strategy*.json')]:
        path = directory / name
        if path.exists():
            receipt[name] = {'sha256': sha(path), 'bytes': path.stat().st_size}
    receipt_path.write_text(json.dumps(receipt, indent=2), encoding='utf8')
    return receipt


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('directory')
    parser.add_argument('--timeout', type=float, default=90)
    args = parser.parse_args()
    print(json.dumps(run(args.directory, args.timeout)))

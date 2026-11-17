"""Preserve the intermediate and apply the exact wording change as bytes."""
from pathlib import Path
import hashlib,json
p=Path('docs/research/solver-accuracy-dense-worlds/outcome.md');archive=Path('output/solver-accuracy-dense-worlds/source-history-v1');original=(archive/'outcome-pre-wording.md').read_bytes();intermediate=p.read_bytes()
before=b'Every terminal state/capture flag, source fingerprint, stop, elapsed time and full gain vector is retained in the analysis artifact.'
after=b'The analysis retains terminal counters/capture flags, stops, elapsed times, full gain vectors and policy digests. Full training-state fingerprints are validated during analysis and retained in the original job/point artifacts, bound through the final replay original-report hashes; they are not duplicated in the analysis projection.'
assert original.count(before)==1;fixed=original.replace(before,after);digest=hashlib.sha256(fixed).hexdigest();assert digest=='d8842e22a9b79725ba417534a03eb6c46335f106905bee2fbb7d55189db27c1e'
assert intermediate.replace(b'\r\r\n',b'\r\n')==fixed
saved=archive/'outcome-newline-intermediate.md';assert not saved.exists();saved.write_bytes(intermediate);p.write_bytes(fixed)
print(json.dumps({'status':'corrected','intermediateSha256':hashlib.sha256(intermediate).hexdigest(),'finalSha256':digest,'numericalChanges':False,'extraCarriageReturnsRemoved':intermediate.count(b'\r\r\n')}))

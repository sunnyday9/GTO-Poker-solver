"""Qualify where checked training fingerprints are retained; keep old text."""
from pathlib import Path
import hashlib,json
p=Path('docs/research/solver-accuracy-dense-worlds/outcome.md');old=p.read_bytes();text=old.decode('utf8');before='Every terminal state/capture flag, source fingerprint, stop, elapsed time and full gain vector is retained in the analysis artifact.'
after='The analysis retains terminal counters/capture flags, stops, elapsed times, full gain vectors and policy digests. Full training-state fingerprints are validated during analysis and retained in the original job/point artifacts, bound through the final replay original-report hashes; they are not duplicated in the analysis projection.'
assert text.count(before)==1
archive=Path('output/solver-accuracy-dense-worlds/source-history-v1/outcome-pre-wording.md');assert not archive.exists();archive.write_bytes(old);p.write_text(text.replace(before,after),encoding='utf8')
print(json.dumps({'status':'corrected','beforeSha256':hashlib.sha256(old).hexdigest(),'afterSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'archive':str(archive),'numericalChanges':False}))

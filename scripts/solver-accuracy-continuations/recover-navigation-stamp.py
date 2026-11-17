"""Restore one accidentally touched navigation-cache timestamp by exact hash.
No solver data is inferred or rewritten; the changed cache bytes are retained.
"""
from pathlib import Path
import datetime,hashlib,json,struct,time
out=Path('output/solver-accuracy-continuations/navigation-stamp-recovery-v1');assert not out.exists();out.mkdir(parents=True)
name='output/solver-accuracy-suits/graph-input-v1/graphify-out/cache/last_query_stamp';stamp=Path(name);prior=json.loads(Path('output/solver-accuracy-suits/progress-receipt-v1.json').read_text())['artifacts'][name];changed=stamp.read_bytes();(out/'changed-cache-bytes.txt').write_bytes(changed)
sha=lambda b:hashlib.sha256(b).hexdigest();expected=prior['sha256'];assert sha(changed)!=expected
# Current chat's own tool execution bounds: the earlier read completed at
#18:57:38.373Z, graph query completed at18:57:40.307Z. graphify writes
#str(time.time()) during that query. Enumerate exact binary64 timestamps.
lower=datetime.datetime.fromisoformat('2026-11-14T18:57:38.373+00:00').timestamp();upper=datetime.datetime.fromisoformat('2026-11-14T18:57:40.307+00:00').timestamp()
bits=lambda f:struct.unpack('>Q',struct.pack('>d',f))[0]
started=time.monotonic();found=None;attempts=0
for raw in range(bits(lower),bits(upper)+1):
 value=struct.unpack('>d',struct.pack('>Q',raw))[0];data=str(value).encode('ascii');attempts+=1
 if len(data)==prior['bytes'] and sha(data)==expected:found=data;break
assert found is not None,'Timestamp preimage absent inside authoritative query window; leave archive unchanged.'
assert stamp.read_bytes()==changed,'Cache changed concurrently; do not restore.'
(out/'recovered-original-bytes.txt').write_bytes(found);stamp.write_bytes(found);assert sha(stamp.read_bytes())==expected
r={'status':'restored-exact-original-bytes','artifact':name,'recordedSha256':expected,'changedSha256':sha(changed),'restoredSha256':sha(stamp.read_bytes()),'recoveredAscii':found.decode(),'originalBytes':prior['bytes'],'queryWindowUtc':['2026-11-14T18:57:38.373Z','2026-11-14T18:57:40.307Z'],'candidateFloatTimestampsChecked':attempts,'elapsedSeconds':time.monotonic()-started,'cause':'Read-style graphify query atomically updates its navigation timestamp next to the supplied graph. Future queries must use a task-owned working copy.','boundary':'Only ephemeral graph navigation timestamp restored, exact historical checksum matched. Changed bytes retained separately; no source, graph structure, strategy or test result changed.'}
(out/'receipt.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r))

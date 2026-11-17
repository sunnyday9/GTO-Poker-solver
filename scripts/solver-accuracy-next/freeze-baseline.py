"""Pair the new acceptance games with the immutable pre-optimization engine."""
from pathlib import Path
import datetime,hashlib,json,shutil
root=Path('output/solver-accuracy-next');candidate=root/'acceptance-v1';old=root/'pilot-v1';target=root/'acceptance-baseline-v1'
if target.exists():raise RuntimeError('Never overwrite baseline protocol')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
shutil.copytree(candidate,target)
m=json.loads((target/'manifest.json').read_text(encoding='utf8'));baseline=json.loads((old/'manifest.json').read_text(encoding='utf8'))
for p,h in baseline['sourceHashes'].items():
 if p=='scripts/solver-accuracy-next/measure.ts':continue
 if sha(old/'source'/p)!=h:raise RuntimeError('Original frozen source drift')
 shutil.copyfile(old/'source'/p,target/'source'/p);m['sourceHashes'][p]=h
m.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),mode='paired-acceptance-baseline',baselineProtocolSha256=sha(old/'manifest.json'),pairedCandidateProtocolSha256=sha(candidate/'manifest.json'))
for slot in m['slots']:slot['id']+='-baseline'
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(target),'sha256':sha(target/'manifest.json'),'slots':len(m['slots'])}))

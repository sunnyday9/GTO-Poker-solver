from pathlib import Path
import hashlib,json
parent=json.loads(Path('output/solver-accuracy-branch-sampling/progress-receipt-v1.json').read_text(encoding='utf8'));base=Path('scripts/solver-accuracy-root-index')
for old,name in [('scripts/solver-accuracy-contested-betting/reference.ts','reference-repair.ts'),('scripts/solver-accuracy-branch-sampling/finite.ts','finite-repair.ts')]:
 p=Path(old);assert hashlib.sha256(p.read_bytes()).hexdigest()==parent['sourceHashes'][old]
 d=base/name;assert not d.exists();s=p.read_text(encoding='utf8')
 if name=='finite-repair.ts':s=s.replace("from '../solver-accuracy-contested-betting/reference'","from './reference-repair'")
 d.write_text(s,encoding='utf8')

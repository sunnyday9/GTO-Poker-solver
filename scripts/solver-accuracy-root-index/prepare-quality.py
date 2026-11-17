"""Create new-stage adapters from immutable, source-bound parent files once."""
from pathlib import Path
import hashlib,json
parent=json.loads(Path('output/solver-accuracy-branch-sampling/progress-receipt-v1.json').read_text(encoding='utf8'))
base=Path('scripts/solver-accuracy-root-index')
for name in ['slot.ts','bench.py','check-finite.ts','export-rules.ts']:
 p=Path('scripts/solver-accuracy-branch-sampling')/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==parent['sourceHashes'][p.as_posix()]
 d=base/name;assert not d.exists();s=p.read_text(encoding='utf8')
 if name=='slot.ts':
  s=s.replace("from './finite'","from '../solver-accuracy-branch-sampling/finite'")
  s=s.replace('c.representation,c.enumerate)','c.representation,c.enumerate,c.rootMode)')
  s=s.replace('common={computeMs,','common={rootMode:c.rootMode,rootIndexStateSha256:sha(join(out,\'root-index.json\')),computeMs,')
  s=s.replace('enumerate:c.enumerate,seed:','enumerate:c.enumerate,rootMode:c.rootMode,seed:')
 elif name=='bench.py':
  s=s.replace('solver-accuracy-branch-sampling','solver-accuracy-root-index').replace("{'matched':48}","{'matched':56}")
  s=s.replace("'enumerate','budgetKind'","'enumerate','rootMode','budgetKind'").replace("'enumerate','seed'","'enumerate','rootMode','seed'")
 elif name=='check-finite.ts':
  s=s.replace("from './finite'","from '../solver-accuracy-branch-sampling/finite'").replace('checks.length,6','checks.length,8')
 elif name=='export-rules.ts':
  s=s.replace('traces.length,48','traces.length,56').replace('solver-accuracy-branch-sampling/export-rules.ts','solver-accuracy-root-index/export-rules.ts')
 d.write_text(s,encoding='utf8')

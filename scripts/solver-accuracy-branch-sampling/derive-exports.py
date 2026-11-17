from pathlib import Path
import hashlib,json
old=Path('scripts/solver-accuracy-deferred-allocation/export-rules.ts');new=Path('scripts/solver-accuracy-branch-sampling/export-rules.ts');assert not new.exists()
source=old.read_text(encoding='utf8');assert source.count('assert.equal(traces.length,20)')==1
result=source.replace('assert.equal(traces.length,20)','assert.equal(traces.length,48)').replace('scripts/solver-accuracy-deferred-allocation/export-rules.ts','scripts/solver-accuracy-branch-sampling/export-rules.ts').replace('all five roots, including new weighted five-player turn ICM and off-menu public prefix','all twelve roots, including the six prior cold regressions under current rules and the new weighted six-player flop ICM with off-menu prefix')
new.write_text(result,encoding='utf8');out=Path('output/solver-accuracy-branch-sampling/rule-derivation-v1.json');assert not out.exists();out.write_text(json.dumps({'old':str(old),'oldSha256':hashlib.sha256(old.read_bytes()).hexdigest(),'new':str(new),'newSha256':hashlib.sha256(new.read_bytes()).hexdigest(),'change':'Trace count48and source/boundary text only. No historical source edited.'},indent=2)+'\n',encoding='utf8')

from pathlib import Path
import datetime
import hashlib
import json
import re
import sys

old = Path(sys.argv[2] if len(sys.argv) > 2 else 'docs/validation/practice-candidate-scope-general-2026-11-13.json')
target = Path(sys.argv[1])
if target.exists():
    raise RuntimeError('Never overwrite a frozen scope')
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
scope = json.loads(old.read_text(encoding='utf8'))
scope.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(), candidate='experimental-range-dcfr-v3', policyRevision='shared-general-profile-v3', reason='Shared range-vector DCFR/LCFR repair, including preflop public chance/action sampling. All ordinary-practice strata remain experimental and ungraded.')
sources = {p: sha(Path(p)) for p in scope['policySources']}
sources['src/solver/range-profile.ts'] = sha(Path('src/solver/range-profile.ts'))
scope['policySources'] = sources
scope['policySourceDigest'] = hashlib.sha256(json.dumps(sources, separators=(',', ':')).encode()).hexdigest()
scope['policyBudget'].update(maxInformationSets=250000, persistentVectorNumericMiB=96, cardCacheMiB=16, previousDefaultInformationSets=60000, equityKernelMaximumBytes=32000000, maxKernelPairRunouts=5000000, fullChanceRankingWorkPerMs=200)
scope['evaluation'].update(status='Repair candidate; new validation required; no ordinary-practice grading', reports=['docs/research/texas-solver-benchmark/outcome.md', 'docs/research/texas-repair/outcome.md'], development='docs/research/texas-repair/range-profile-math-review.md')
scope['previousCandidate'] = {'path': old.as_posix(), 'sha256': sha(old)}
target.write_text(json.dumps(scope, indent=2) + '\n', encoding='utf8')
source = Path('src/practice/training-support.ts')
text = source.read_text(encoding='utf8')
for field, value in [('candidate', scope['candidate']), ('policyRevision', scope['policyRevision']), ('policySourceDigest', scope['policySourceDigest']), ('candidateManifestHash', sha(target))]:
    text, count = re.subn(field + r":'[^']*'", field + ":'" + value + "'", text, count=1)
    if count != 1:
        raise RuntimeError('Scope identity field missing: ' + field)
source.write_text(text, encoding='utf8')
print(json.dumps({'manifest': str(target), 'sha256': sha(target), 'policySourceDigest': scope['policySourceDigest']}))

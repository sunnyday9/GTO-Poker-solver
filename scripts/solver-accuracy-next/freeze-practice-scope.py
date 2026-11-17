from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v2.json')
target=Path('docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v3.json')
if target.exists():raise RuntimeError('Never overwrite scope metadata')
scope=json.loads(old.read_text(encoding='utf8'))
scope.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-range-dcfr-v3-optimized1',reason='Operator-preserving range-vector performance changes: exact numeric card-set cache keys, cached regret normalization and synchronous sibling reach reuse. Five-second default and wager model unchanged. All 64 ordinary-practice cells remain experimental and ungraded.')
scope['policySources']={p:sha(Path(p)) for p in scope['policySources']}
scope['policySourceDigest']=hashlib.sha256(json.dumps(scope['policySources'],separators=(',',':')).encode()).hexdigest()
scope['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
scope['policyBudget']['offlineMaximumMilliseconds']=600000
scope['evaluation'].update(status='Convergence/performance candidate; ordinary-practice accuracy unverified',promotion=False,ordinaryPracticePromotion=False,reports=scope['evaluation']['reports']+['docs/research/solver-accuracy-next/outcome.md'])
target.write_text(json.dumps(scope,indent=2)+'\n',encoding='utf8')
source=Path('src/practice/training-support.ts');text=source.read_text(encoding='utf8')
for field,value in [('candidate',scope['candidate']),('policySourceDigest',scope['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1)
 if count!=1:raise RuntimeError('Scope field missing')
source.write_text(text,encoding='utf8');print(json.dumps({'manifest':target.as_posix(),'sha256':sha(target),'policySourceDigest':scope['policySourceDigest']}))

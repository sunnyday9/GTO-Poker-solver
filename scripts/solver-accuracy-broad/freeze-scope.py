from pathlib import Path
import datetime,hashlib,json,re,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-external-cfr-2026-11-14-v4-v2.json');target=Path('docs/validation/practice-candidate-scope-public-cache-2026-11-14-v4-v3.json')
if target.exists():raise RuntimeError('Never overwrite scope')
test=Path('tests/training-support.test.ts');backup=Path('output/solver-accuracy-broad/baseline-v1/maintained-tests')/test.name;backup.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(test,backup)
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-external-cfr-v4-public-cache1',reason='Operator-preserving sharing of immutable public betting data and exact own/public observation keys. Cache full falls back to uncached execution. Broad verification goal remains active; all ordinary-practice cells remain experimental/ungraded.')
s['policySources']={p:sha(Path(p)) for p in s['policySources']};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(publicBettingStateCacheNodes=8192,publicObservationCacheKeys='at most maxInformationSets; then uncached fallback')
s['evaluation'].update(status='Public-state acceleration candidate; broad verification incomplete',promotion=False,ordinaryPracticePromotion=False,reports=s['evaluation']['reports']+['docs/research/solver-accuracy-broad/outcome.md'])
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1)
 if count!=1:raise RuntimeError('Scope field missing')
p.write_text(text,encoding='utf8');test.write_text(test.read_text(encoding='utf8').replace(old.name,target.name),encoding='utf8');print(json.dumps({'scope':target.as_posix(),'sha256':sha(target),'sourceDigest':s['policySourceDigest']}))

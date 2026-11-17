from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v3.json');target=Path('docs/validation/practice-candidate-scope-external-cfr-2026-11-14-v4-v2.json')
if target.exists():raise RuntimeError('Never overwrite scope')
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-range-external-cfr-v4',policyRevision='shared-general-profile-v4',reason='Balanced active-player rotation and importance-correct all-updater-action traversal for larger private-deal games, informed by primary TexasSolver/OpenSpiel source. Heads-up vector operator and five-second default retained; all ordinary-practice cells remain experimental/ungraded.')
s['policySources']={p:sha(Path(p)) for p in s['policySources']};s['policySources']['src/solver/external-cfr.ts']=sha(Path('src/solver/external-cfr.ts'))
s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(externalOpponentExploration=.1,externalMaximumVisits=4096,externalMaximumActiveRangeCombos=64,balancedActivePlayerUpdates=True)
s['evaluation'].update(status='External-action sampler candidate; independent validation required; ordinary-practice accuracy unverified',promotion=False,ordinaryPracticePromotion=False,reports=s['evaluation']['reports']+['docs/research/solver-accuracy-texas/outcome.md'])
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policyRevision',s['policyRevision']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1)
 if count!=1:raise RuntimeError('Scope field missing')
p.write_text(text,encoding='utf8')
test=Path('tests/training-support.test.ts');test.write_text(test.read_text(encoding='utf8').replace('practice-candidate-scope-range-dcfr-2026-11-14-v3.json',target.name),encoding='utf8')
print(json.dumps({'scope':target.as_posix(),'sha256':sha(target),'sourceDigest':s['policySourceDigest']}))

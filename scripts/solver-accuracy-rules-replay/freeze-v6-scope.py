from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json');target=Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json');assert not target.exists()
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-external-cfr-v6-pot-eligibility1',policyRevision='shared-general-profile-v6',reason='Correct integer settlement: merge contribution tiers with identical pre-showdown eligible players; retain genuine sidepots and unmatched refunds. Changes chip/ICM/bounty terminal inputs. Broad accuracy remains partial; all ordinary-practice categories stay ungraded.')
s['policySources']={p:sha(Path(p)) for p in s['policySources']};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['evaluation'].update(status='Pot-eligibility correction candidate; independent qualification in progress; broad GTO incomplete',promotion=False,ordinaryPracticePromotion=False,reports=s['evaluation']['reports']+['docs/research/solver-accuracy-rules-replay/outcome.md'])
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policyRevision',s['policyRevision']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1);assert count==1
p.write_text(text,encoding='utf8');test=Path('tests/training-support.test.ts');test.write_text(test.read_text(encoding='utf8').replace(old.name,target.name),encoding='utf8');print(json.dumps({'scope':str(target),'sha256':sha(target),'sourceDigest':s['policySourceDigest']}))

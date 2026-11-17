from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-public-cache-2026-11-14-v4-v3.json');target=Path('docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json')
if target.exists():raise RuntimeError('Never overwrite scope')
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-external-cfr-v5-flop-symmetry1',policyRevision='shared-general-profile-v5',reason='Share the six simultaneous flop presentation orders; preserve exact card identities, later reveal order and betting history. Public-state acceleration retained. Broad verification incomplete; all ordinary-practice categories remain experimental/ungraded.')
s['policySources']={p:sha(Path(p)) for p in s['policySources']};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(flopObservation='sorted first three exact cards; turn/river retain reveal order; unchanged chance weights')
s['evaluation'].update(status='Flop-symmetry candidate; broad verification incomplete',promotion=False,ordinaryPracticePromotion=False)
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policyRevision',s['policyRevision']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1);assert count==1
p.write_text(text,encoding='utf8');test=Path('tests/training-support.test.ts');test.write_text(test.read_text(encoding='utf8').replace(old.name,target.name),encoding='utf8');print(json.dumps({'scope':target.as_posix(),'sha256':sha(target),'sourceDigest':s['policySourceDigest']}))

from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json');target=Path('docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json');assert not target.exists()
s=json.loads(old.read_text());s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-supported-outcome-cfr-v7',policyRevision='shared-general-profile-v7',reason='Correct own-reach averaging support after zero-policy opponent actions in the broad-support outcome branch. Legacy OutcomeCfr/checkpoint behavior retained; no learned baselines or ordinary-practice quality promotion.')
paths=list(s['policySources'])+['src/solver/supported-outcome-cfr.ts'];s['policySources']={p:sha(Path(p)) for p in paths};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(outcomeOpponentExploration=.1,outcomeUpdaterExploration=.6,outcomeMaximumVisits=512,outcomeCommit='Whole successful traversal commits allocations, regrets, sums and traversal RNG atomically',legacyOutcome='Unchanged OutcomeCfr episodes and old saved-study trainer/checkpoint methods; GeneralSolver has no portable trainer checkpoint')
target.write_text(json.dumps(s,indent=2)+'\n');p=Path('src/practice/training-support.ts');text=p.read_text()
for field,value in [('candidate',s['candidate']),('policyRevision',s['policyRevision']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1);assert count==1
p.write_text(text);test=Path('tests/training-support.test.ts');test.write_text(test.read_text().replace(old.name,target.name).replace('shared-general-profile-v6','shared-general-profile-v7'))
print(json.dumps({'scope':str(target),'sha256':sha(target),'policySourceDigest':s['policySourceDigest']}))

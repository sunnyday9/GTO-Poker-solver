from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json');target=Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json');assert not target.exists()
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-external-cfr-v6-pot-eligibility-save-lineage2',reason='Correct eligible-pot terminal utilities with per-hand historical practice settlement and incompatible-payoff checkpoint isolation. General v6 strategy core unchanged from the first scope; broad accuracy remains partial and all ordinary-practice categories stay ungraded.')
paths=list(s['policySources'])+['src/practice/legacy-settlement.ts','src/analysis/snapshot-validation.ts'];s['policySources']={p:sha(Path(p)) for p in paths};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(practiceHistoricalSettlement='Completed old hands retain contribution-tiers-v1; new/unfinished hands use eligible-pots-v2',sampledCheckpointSettlement='eligible-pots-v2 context tag; incompatible old decisions restart with existing warning')
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1);assert count==1
p.write_text(text,encoding='utf8');test=Path('tests/training-support.test.ts');test.write_text(test.read_text(encoding='utf8').replace(old.name,target.name),encoding='utf8');print(json.dumps({'scope':str(target),'sha256':sha(target),'sourceDigest':s['policySourceDigest']}))

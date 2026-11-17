from pathlib import Path
import datetime,hashlib,json,re
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
old=Path('docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json');target=Path('docs/validation/practice-candidate-scope-selective-actions-2026-11-15-v8-v1.json');assert not target.exists()
s=json.loads(old.read_text(encoding='utf8'));s.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),candidate='experimental-selective-action-cfr-v8',policyRevision='shared-general-profile-v8',reason='Integrate measured public per-updater traversal allocation, retaining supported outcome fallback and all ordinary-practice categories ungraded. Frozen finite acceptance8/16passes versusv7 1/16; broad all-wide postflop coverage unresolved.')
paths=list(s['policySources'])+['src/solver/action-work.ts'];s['policySources']={p:sha(Path(p)) for p in paths};s['policySourceDigest']=hashlib.sha256(json.dumps(s['policySources'],separators=(',',':')).encode()).hexdigest();s['previousCandidate']={'path':old.as_posix(),'sha256':sha(old)}
s['policyBudget'].update(selectiveSupport=[65,256],selectiveExternalMaximumVisits=4096,selectiveSupportTimesWorkMaximum=8192,publicForecastMaximumNodes=12000,publicForecastMaximumDepth=256,publicForecastDeadline='Included in unchanged decision budget; incomplete forecast authorizes no extra external traversal')
target.write_text(json.dumps(s,indent=2)+'\n',encoding='utf8');p=Path('src/practice/training-support.ts');text=p.read_text(encoding='utf8')
for field,value in [('candidate',s['candidate']),('policyRevision',s['policyRevision']),('policySourceDigest',s['policySourceDigest']),('candidateManifestHash',sha(target))]:
 text,count=re.subn(field+r":'[^']*'",field+":'"+value+"'",text,count=1);assert count==1
p.write_text(text,encoding='utf8');p=Path('tests/training-support.test.ts');p.write_text(p.read_text(encoding='utf8').replace(old.name,target.name).replace('shared-general-profile-v7','shared-general-profile-v8'),encoding='utf8')
print(json.dumps({'scope':str(target),'sha256':sha(target),'policySourceDigest':s['policySourceDigest']}))

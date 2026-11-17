"""Summarize every profiling case without claiming a cache or quality pass."""
from pathlib import Path
from collections import Counter
import hashlib,json,math,sys
root=Path('output/solver-accuracy-terminal-work');protocol=root/'profile-protocol-v1';run=root/'profile-command-v1';out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
m=read(protocol/'manifest.json');protocol_sha=sha(protocol/'manifest.json')
for name,h in m['sourceHashes'].items():assert sha(Path(name))==h and sha(protocol/'source'/name)==h
for name,h in m['inputs'].items():assert sha(protocol/name)==h
group=read(run/'artifacts/report.json');assert group['planned']==group['terminal']==m['cases']==14 and group['protocolSha256']==protocol_sha and{v['case']for v in group['records']}==set(range(14));rows=[]
for i in range(14):
 base=run/'artifacts'/f'case-{i:03}';receipt=read(base/'receipt.json');p=base/'artifacts/report.json';row={'case':i,'processStatus':receipt['status'],'exitCode':receipt['exitCode']}
 if not p.is_file():row['status']='no-report';rows.append(row);continue
 r=read(p);assert r['case']==i and r['protocolSha256']==protocol_sha and r['qualityCasesAdded']==0;c=r['control'];v=r['profile'];s=v['stats']
 equal=(c['fingerprint']==v['fingerprint']and c['stepCalls']==v['stepCalls']and c['successfulEpisodes']==v['successfulEpisodes']and c['root']==v['root']and c['continuationSeen']==v['continuationSeen']and c['continuationUnknown']==v['continuationUnknown']and c['status']==v['status'])
 passed=r['status']=='passed'and receipt['status']=='terminal'and receipt['exitCode']==0
 if passed:
  assert equal and v['successfulEpisodes']==m['successfulEpisodes']and v['status']=='target-complete'
  assert s['returnCalls']==s['settleCalls']==s['terminalSignatureQueries']==s['stackQueries']
  assert s['settleInstanceHits']<=s['settleCalls']and s['rankInstanceHits']<=s['rankCalls']
  assert all(math.isfinite(x)and x>=0 for x in s.values())
  for name in ['Terminal','Stack','Rank']:assert s[f'tracked{name}Signatures']<=m['signatureCap']
 row.update(id=r['id'],players=r['players'],objective=r['objective'],status=r['status'],identityMatched=equal,measured=passed,controlMs=c['elapsedMs'],instrumentedMs=v['elapsedMs'],traversal=v['diagnostics']['traversal'],stats=s,reportSha256=sha(p),fingerprint=v['fingerprint'],qualityGrade=None)
 if passed:
  row.update(freshDealRankComputations=s['rankCalls']-s['rankInstanceHits'],returnInclusiveFractionOfInstrumented=s['returnInclusiveMs']/v['elapsedMs'],settleInclusiveFractionOfInstrumented=s['settleInclusiveMs']/v['elapsedMs'],rankInclusiveFractionOfInstrumented=s['rankInclusiveMs']/v['elapsedMs'])
  if s['rankSignatureCapMisses']==0:
   assert s['rankSignatureHits']>=s['rankInstanceHits'];row['repeatedFreshDealRankComputations']=s['rankSignatureHits']-s['rankInstanceHits']
  else:row['repeatedFreshDealRankComputations']=None
  if s['terminalSignatureCapMisses']==0:
   assert s['terminalSignatureHits']>=s['settleInstanceHits'];row['repeatedFreshStateSettlements']=s['terminalSignatureHits']-s['settleInstanceHits']
  else:row['repeatedFreshStateSettlements']=None
 rows.append(row)
assert read(run/'receipt.json')['exitCode']==(0 if all(r['exitCode']==0 for r in rows)else 1)
result={'protocolSha256':protocol_sha,'plannedCases':14,'terminalCases':14,'measuredPairs':sum(r.get('measured',False)for r in rows),'statuses':dict(Counter(r['status']for r in rows)),'rows':rows,'qualityCasesAdded':0,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'goalComplete':False,'boundary':'Identity-controlled, fixed-work observational profile. Inclusive timers overlap and contain wrapper overhead; run order/JIT differ. No additive timing attribution, cache speedup, cold-budget, fresh acceptance or broad strategy-quality claim. Capacity misses are unretained queries, not unique unseen keys; key bytes are not heap bounds.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'planned':14,'measuredPairs':result['measuredPairs'],'statuses':result['statuses'],'qualityCasesAdded':0}),flush=True)

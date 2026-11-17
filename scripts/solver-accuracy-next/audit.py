"""Audit append-only study identities, all profile probabilities and matched-pass equality."""
from pathlib import Path
import gzip,hashlib,json,sys
root=Path('output/solver-accuracy-next');target=root/'audit-v1.json'
if target.exists():raise RuntimeError('Never overwrite audit')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
reports={};policy_rows=0;max_error=0
for name in ['pilot','extension','optimized','acceptance']:
 protocol=root/(name+'-v1');results=root/(name+'-results-v1');m=json.loads((protocol/'manifest.json').read_text(encoding='utf8'));r=json.loads((results/'report.json').read_text(encoding='utf8'))
 if r['manifestSha256']!=sha(protocol/'manifest.json') or len(r['results'])!=len(m['slots']):raise RuntimeError('Study identity/count mismatch '+name)
 if [s['id'] for s in m['slots']]!=[x['identity'] for x in r['results']]:raise RuntimeError('Slot order/identity mismatch')
 for p,h in m['sourceHashes'].items():
  if sha(protocol/'source'/p)!=h:raise RuntimeError('Frozen source drift')
 for p,h in m['referenceHashes'].items():
  if sha(protocol/'reference'/p)!=h:raise RuntimeError('Frozen reference drift')
 for x in r['results']:
  if x['status']!='evaluated':continue
  if x['grade']!=all(v<=m['maxGainFractionPot'] for v in x['evaluation']['normalizedGains']):raise RuntimeError('Grade mismatch')
  path=results/'rows'/(x['identity']+'.policy.json.gz')
  if sha(path)!=x['policySha256']:raise RuntimeError('Profile drift')
  rows=json.loads(gzip.decompress(path.read_bytes()))
  if len(rows)!=x['queriedInformationSets']:raise RuntimeError('Policy row mismatch')
  for row in rows:
   values=row['frequencies'];error=abs(sum(values)-1);max_error=max(max_error,error)
   if len(values)!=len(row['actions']) or any(not 0<=v<=1 for v in values) or error>1e-12:raise RuntimeError('Invalid profile')
   policy_rows+=1
 reports[name]=r
comparisons=[]
for case,passes,seconds,seed in [('queen-dry',23,5,7951),('queen-dry',72,15,13007),('nine-draw',23,5,7951),('nine-draw',78,15,7951)]:
 prefix='fresh-flop-'+case+'-asymmetric'
 old=next(r for r in reports['pilot']['results'] if r['identity']==f'{prefix}-s{seconds}-seed{seed}')
 new=next(r for r in reports['optimized']['results'] if r['identity']==f'{prefix}-fixed{passes}')
 if old['diagnostics']['updates']!=passes or new['diagnostics']['updates']!=passes or old['policySha256']!=new['policySha256'] or old['evaluation']!=new['evaluation']:raise RuntimeError('Matched-pass operator differs')
 comparisons.append({'baseline':old['identity'],'optimized':new['identity'],'passes':passes,'policySha256':new['policySha256'],'queriedRows':new['queriedInformationSets'],'equal':True})
result={'status':'passed','policyRows':policy_rows,'maxFrequencySumError':max_error,'matchedPasses':comparisons,'studies':{k:{'expected':v['expected'],'statuses':{s:sum(x['status']==s for x in v['results']) for s in set(x['status'] for x in v['results'])},'passed':sum(x['grade'] is True for x in v['results']),'failed':sum(x['grade'] is False for x in v['results'])} for k,v in reports.items()},'boundary':'Matched-pass equality and artifact/grade accounting; not a universal GTO certificate.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps(result))

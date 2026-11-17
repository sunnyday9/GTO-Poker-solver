"""Independent exact-rational tensor values; separate implementation path."""
from pathlib import Path
from fractions import Fraction as F
from itertools import product
import hashlib,json,math,sys
source=Path(sys.argv[1]);out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True)
fixtures=json.loads((source/'fixtures.json').read_text(encoding='utf8'));checks=[]
for c in fixtures:
 n=len(c['sizes']);mix=[[F(v,d)for v in counts]for counts,d in zip(c['counts'],c['denominators'])];assert all(sum(v)==1 for v in mix)
 profiles=list(product(*(range(k)for k in c['sizes'])));values=[F(0)]*n;pure=[[F(0)]*k for k in c['sizes']]
 for row,choices in enumerate(profiles):
  probability=math.prod(mix[p][k]for p,k in enumerate(choices))
  for p in range(n):
   utility=F(c['payoffs'][row*n+p]);values[p]+=probability*utility;other=math.prod(mix[q][choices[q]]for q in range(n)if q!=p);pure[p][choices[p]]+=other*utility
 gaps=[max(pure[p])-values[p]for p in range(n)];assert all(v>=0 for v in gaps)
 for p in range(n):
  assert abs(float(values[p])-c['evaluation']['values'][p])<1e-10
  assert abs(float(gaps[p])-c['evaluation']['restrictedGaps'][p])<1e-10
  for a in range(c['sizes'][p]):assert abs(float(pure[p][a])-c['evaluation']['pureValues'][p][a])<1e-10
 checks.append({'id':c['id'],'values':list(map(str,values)),'pureValues':[list(map(str,v))for v in pure],'restrictedGaps':list(map(str,gaps))})
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
report={'status':'passed','checks':checks,'fixturesSha256':sha(source/'fixtures.json'),'nodeReportSha256':sha(source/'report.json'),'sourceSha256':sha(Path(__file__)),'boundary':'Independent Fraction arithmetic and recursive Cartesian products, including zero mixture support, unequal populations and2/3/4/9players. Normal-form tensor arithmetic only, not poker or broad Nash certification.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'status':'passed','fixtures':len(checks)}))

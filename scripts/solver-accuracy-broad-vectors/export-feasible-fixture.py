from pathlib import Path
from fractions import Fraction as F
from itertools import combinations
import hashlib,json,math,sys
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=Path('output/solver-accuracy-broad-vectors/operator-protocol-v2');out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True);parent=json.loads((source/'manifest.json').read_text());assert sha(source/'fixture.json')==parent['fixtureSha256'];fixture=json.loads((source/'fixture.json').read_text());samples=[];marginals=0
for full in fixture['samples']:
 if len(full['batch'])!=3:continue
 valid=[i for i,w in enumerate(full['weights']) if F(w)>0];K=len(valid)
 for requested in [1,2,3]:
  b=min(K,requested);subsets=list(combinations(valid,b)) if K else [()];expected=[F(0)]*3
  for subset in subsets:
   if K:
    weights=[F(full['weights'][i])*K/b for i in subset];batch=[full['batch'][i] for i in subset]
    for i,w in zip(subset,weights):expected[i]+=w/len(subsets)
   else:weights=[F(0)];batch=[0]
   samples.append(dict(full,requestedBatch=requested,batch=batch,weights=list(map(str,weights)),probability=str(F(full['probability'])/len(subsets))))
  assert expected==list(map(F,full['weights']));marginals+=3
fixture['samples']=samples;fixture['selection']='Uniform subset of K collision-compatible combos after opponents/runout; inclusion B/K; all-zero draw retained.'
(out/'fixture.json').write_text(json.dumps(fixture,indent=2)+'\n',encoding='utf8');(out/'manifest.json').write_text(json.dumps(dict(parent,fixtureSha256=sha(out/'fixture.json'),parentManifestSha256=sha(source/'manifest.json'),conditionalMarginalEqualities=marginals,feasibleSamplerSourceSha256=sha(Path('scripts/solver-accuracy-broad-vectors/feasible-sampler.ts'))),indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'samples':len(samples),'exactConditionalMarginalEqualities':marginals,'sha256':sha(out/'manifest.json')}))

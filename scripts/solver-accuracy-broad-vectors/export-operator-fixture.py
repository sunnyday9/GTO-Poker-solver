from pathlib import Path
from fractions import Fraction as F
from itertools import product,combinations
from collections import defaultdict
import ast,hashlib,json,math,sys
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
protocol=Path('output/solver-accuracy-broad-vectors/math-protocol-v1');manifest=json.loads((protocol/'manifest.json').read_text());source=Path('scripts/solver-accuracy-broad-vectors/expectation.py');assert sha(source)==manifest['sourceSha256']
# Share the frozen toy's policy/payoff definition, not its sampler/operator.
names={'pair','policy0','policy1','policy2','leaf_policy','utility','leaf_key','root_key','add','leaf_values'};tree=ast.parse(source.read_text(encoding='utf8'));definitions=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in names];exec(compile(ast.Module(body=definitions,type_ignores=[]),str(source),'exec'))
data=json.loads((protocol/'input.json').read_text());deck=set(data['deck']);ranges=[[(set(h['cards']),F(h['weight'])) for h in r] for r in data['ranges']];N=len(ranges[0]);expected=defaultdict(F);policies={};worlds=0;world_mass=F(0)
key=lambda fields:json.dumps(fields,separators=(',',':'))
for h in range(N):
 policies[key(root_key(h))]=list(map(str,policy0(h)))
 for c,a,b,d in product(data['deck'],range(2),range(2),range(2)):policies[key(leaf_key(h,c,a,b,d))]=list(map(str,leaf_policy(h,c,a,b,d)))
for j,c,a in product(range(2),data['deck'],range(2)):policies[key(['opponent1',j,c,a])]=list(map(str,policy1(j,c,a)))
for k,c,a,b in product(range(2),data['deck'],range(2),range(2)):policies[key(['opponent2',k,c,a,b])]=list(map(str,policy2(k,c,a,b)))
for h,j,k in product(range(N),range(2),range(2)):
 own,w0=ranges[0][h];one,w1=ranges[1][j];two,w2=ranges[2][k]
 if len(own|one|two)!=6:continue
 boards=deck-own-one-two;world_mass+=w0*w1*w2
 for c in boards:
  worlds+=1;weight=w0*w1*w2/len(boards);children=[]
  for a in range(2):
   v=F(0)
   for b,d in product(range(2),repeat=2):
    values,mean=leaf_values(h,j,k,c,a,b,d);reach=policy1(j,c,a)[b]*policy2(k,c,a,b)[d];v+=reach*mean
    for z in range(2):add(expected,leaf_key(h,c,a,b,d),'regret',z,weight*reach*(values[z]-mean));add(expected,leaf_key(h,c,a,b,d),'average',z,weight*policy0(h)[a]*leaf_policy(h,c,a,b,d)[z])
   children.append(v)
  v=sum(policy0(h)[a]*children[a] for a in range(2))
  for a in range(2):add(expected,root_key(h),'regret',a,weight*(children[a]-v));add(expected,root_key(h),'average',a,weight*policy0(h)[a])
samples=[]
for eta in [F(1,10),F(1,5)]:
 for batch in range(1,N+1):
  subsets=list(combinations(range(N),batch))
  for j,(one,w1) in enumerate(ranges[1]):
   mass=sum(w for two,w in ranges[2] if not one&two)
   for k,(two,w2) in enumerate(ranges[2]):
    if one&two:continue
    qprivate=w1*w2/mass;boards=sorted(deck-one-two);correction=F(len(boards),len(boards)-2)
    for c in boards:
     paths=[]
     for a in range(2):
      s1=policy1(j,c,a);q1=tuple((1-eta)*p+eta/2 for p in s1);branch=[]
      for b,d in product(range(2),repeat=2):
       s2=policy2(k,c,a,b);q2=tuple((1-eta)*p+eta/2 for p in s2);branch.append((b,d,q1[b]*q2[d]))
      paths.append(branch)
     for subset in subsets:
      weights=[ranges[0][h][1]*mass*correction*F(N,batch) if not ranges[0][h][0]&(one|two) and c not in ranges[0][h][0] else F(0) for h in subset]
      for action_tree in product(*paths):samples.append({'batch':list(subset),'opponents':[j,k],'board':c,'exploration':str(eta),'weights':list(map(str,weights)),'choices':[v for b,d,q in action_tree for v in (b,d)],'probability':str(qprivate/len(boards)/len(subsets)*math.prod(p[2] for p in action_tree))})
value={'schema':'riverlab.vector-operator-fixture.v1','model':data,'policies':policies,'fullEnumeration':{'privatePublicWorlds':worlds,'privateMass':str(world_mass),'entries':[{'key':key(k),'kind':kind,'action':action,'value':str(v)} for (k,kind,action),v in expected.items()]},'samples':samples}
(out/'fixture.json').write_text(json.dumps(value,indent=2)+'\n',encoding='utf8');(out/'manifest.json').write_text(json.dumps({'schema':'riverlab.vector-operator-implementation-check.v1','fixtureSha256':sha(out/'fixture.json'),'toySourceSha256':sha(source),'exporterSha256':sha(Path(__file__)),'operatorSourceSha256':sha(Path('scripts/solver-accuracy-broad-vectors/vector-operator.ts')),'boundary':'Production-independent full enumeration and sample-proposal fixture for the isolated TS operator; no strategy-quality certificate.'},indent=2)+'\n',encoding='utf8');print(json.dumps({'fixture':str(out/'fixture.json'),'samples':len(samples),'expectedEntries':len(expected),'sha256':sha(out/'manifest.json')}))

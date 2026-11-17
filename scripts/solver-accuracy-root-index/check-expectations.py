"""Independent exact-rational schedule identities; no poker quality claim."""
from fractions import Fraction as F
from itertools import product
from pathlib import Path
import json,sys
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
rows=[]
utilities=[[F(2),F(0)],[F(0),F(1)]]
for prior in [[F(1,2),F(1,2)],[F(1,4),F(3,4)]]:
 for proposal in [[F(1,2),F(1,2)],[F(1,4),F(3,4)]]:
  for sigma in [[F(1,2),F(1,2)],[F(1),F(0)],[F(1,5),F(4,5)]]:
   dense_values=[sum(prior[j]*utilities[j][a]for j in range(2))for a in range(2)]
   dense_base=sum(sigma[a]*dense_values[a]for a in range(2));expected=[sum([F(2),F(5)])*(v-dense_base)for v in dense_values]
   actual=[F(0),F(0)]
   for sequence in product(range(2),repeat=2):
    probability=proposal[sequence[0]]*proposal[sequence[1]];delta=[F(0),F(0)]
    for j,weight in zip(sequence,[F(2),F(5)]):
     base=sum(sigma[a]*utilities[j][a]for a in range(2))
     for a in range(2):delta[a]+=weight*prior[j]/proposal[j]*(utilities[j][a]-base)
    for a in range(2):actual[a]+=probability*delta[a]
   assert actual==expected
   rows.append({'prior':list(map(str,prior)),'proposal':list(map(str,proposal)),'sigma':list(map(str,sigma)),'expectedRegrets':list(map(str,expected))})
# Null incompatible worlds contribute zero rather than a conditionally renormalized law.
for pnull in [F(1,4),F(1,2),F(3,4)]:
 live=1-pnull;utility=F(3);expected=live*utility;assert pnull*0+live*utility==expected
 assert utility!=expected
 rows.append({'nullProbability':str(pnull),'unconditionalValue':str(expected),'discardAndRenormalizeValue':str(utility)})
# Frozen equal weights integrate a full deterministic cycle; unequal weights do not.
delta=[[F(1),F(-1)],[F(-1),F(1)]]
assert [sum(F(3)*d[a]for d in delta)for a in range(2)]==[0,0]
assert [sum(w*d[a]for w,d in zip([2,4],delta))for a in range(2)]==[-2,2]
# Observed root rows remain distinct. Importance repairs each row separately.
for observed in range(2):
 got=sum(F(1,2)*(F(1,4)if j==0 else F(3,4))/F(1,2)*int(j==observed)for j in range(2))
 assert got==[F(1,4),F(3,4)][observed]
(out/'report.json').write_text(json.dumps({'status':'passed','rationalCases':rows,'constantBlockEquality':True,'unequalBlockRedPreserved':True,'separatelyObservedRows':True,'boundary':'Exact rational idealized proposal identities. Actual wrapper and finite-bin PRNG implementation are tested separately; no multiplayer convergence or poker certificate.'},indent=2)+'\n',encoding='utf8')
print(json.dumps({'status':'passed','rationalCases':len(rows)}))

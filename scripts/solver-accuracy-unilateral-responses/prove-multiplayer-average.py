"""Exact counterexample to a generic multiplayer average-policy guarantee.
This is not evidence that the poker trainer follows the constructed cycle.
"""
from pathlib import Path
from fractions import Fraction as F
from itertools import product
import json,sys
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
profiles=[(1,0,0),(0,1,0),(0,0,1)]
def utility(actions):
 if len(set(actions))==1:return(F(0),)*3
 minority=next(i for i in range(3)if actions.count(actions[i])==1)
 return tuple(F(2 if i==minority else-1)for i in range(3))
def describe(v):return{'exact':str(v),'decimal':float(v)}
results=[]
for label,weights in [('uniform',[F(1)]*3),('linear-3000',[F(1000*(3000-1),2),F(1000*(3000+1),2),F(1000*(3000+3),2)])]:
 total=sum(weights);joint=[w/total for w in weights];marginal=joint;actual=[sum(w*utility(a)[i]for w,a in zip(joint,profiles))for i in range(3)];external=[];baseline=[F(0)]*3;best=[F(-100)]*3
 for i in range(3):
  values=[sum(w*utility(tuple(action if j==i else a[j]for j in range(3)))[i]for w,a in zip(joint,profiles))for action in [0,1]];external.append(max(values)-actual[i]);assert external[-1]==0
 for actions in product([0,1],repeat=3):
  p=F(1)
  for i,a in enumerate(actions):p*=marginal[i]if a else 1-marginal[i]
  u=utility(actions);assert sum(u)==0
  for i in range(3):baseline[i]+=p*u[i]
 for i in range(3):
  for action in [0,1]:
   value=F(0)
   for others in product([0,1],repeat=2):
    at=0;p=F(1);actions=[]
    for j in range(3):
     if j==i:actions.append(action)
     else:a=others[at];at+=1;actions.append(a);p*=marginal[j]if a else 1-marginal[j]
    value+=p*utility(tuple(actions))[i]
   best[i]=max(best[i],value)
 gains=[b-a for a,b in zip(baseline,best)];assert all(g>F(44,100)for g in gains)
 if label=='uniform':assert gains==[F(4,9)]*3
 results.append({'weighting':label,'externalRegrets':[describe(v)for v in external],'independentAveragePolicyGains':[describe(v)for v in gains]})
report={'status':'passed','game':'Three-player two-action minority game: sole minority gets2, majority players-1, unanimous profile0; constant sum0.','cycle':profiles,'results':results,'boundary':'Exact rational witness that zero external regret of a temporal joint sequence does not imply an independent-average Nash profile for three-player zero-sum games, including linearly weighted averages. It does not show that the poker implementation follows this cycle, identify the cause of a measured poker gain, or prove that every multiplayer CFR run fails.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report))

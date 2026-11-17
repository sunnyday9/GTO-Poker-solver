"""Original exact-rational conditional-vector operator check; no poker imports."""
from pathlib import Path
from fractions import Fraction as F
from itertools import product,combinations
from collections import defaultdict
import hashlib,json,math,sys

HERE=Path(__file__);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def pair(p):return (p,1-p)
def policy0(h):return [pair(F(0)),pair(F(2,3)),pair(F(1,2))][h]
def policy1(j,c,a):return pair(F(0) if j==0 and a==0 else F(1+c%2,3) if j==0 else F(a+1,4))
def policy2(k,c,a,b):return pair(F(0) if k==0 and a==0 and b==0 else F(1+c%3,4) if k==0 else F(1) if b==1 else F(1,5))
def leaf_policy(h,c,a,b,d):return pair(F(1+(h+c+a+b+d)%3,4))
def utility(h,j,k,c,a,b,d,z):return 3*(h-1)+c-3+2*b-3*d+a*(-9 if j==0 else 4)+z*((-1)**(c+d)*(2+h)+a-b)
def leaf_key(h,c,a,b,d):return ('leaf',h,c,a,b,d)
def root_key(h):return ('root',h)  # No sampled future card or opponent hand.
def add(table,key,kind,action,value):table[(key,kind,action)]+=value
def leaf_values(h,j,k,c,a,b,d):
 values=[F(utility(h,j,k,c,a,b,d,z)) for z in range(2)];p=leaf_policy(h,c,a,b,d);return values,sum(p[z]*values[z] for z in range(2))

def run(data):
 deck=set(data['deck']);ranges=[[ (set(h['cards']),F(h['weight'])) for h in r] for r in data['ranges']]
 target=ranges[0];expected=defaultdict(F);world_mass=F(0);worlds=[]
 for h,j,k in product(range(len(target)),range(2),range(2)):
  own,w0=target[h];one,w1=ranges[1][j];two,w2=ranges[2][k]
  if len(own|one|two)!=6:continue
  boards=sorted(deck-own-one-two);weight=w0*w1*w2;world_mass+=weight
  for c in boards:
   chance=weight/len(boards);worlds.append((h,j,k,c,chance));root_values=[]
   for a in range(2):
    value=F(0);s1=policy1(j,c,a)
    for b,d in product(range(2),repeat=2):
     s2=policy2(k,c,a,b);values,mean=leaf_values(h,j,k,c,a,b,d);key=leaf_key(h,c,a,b,d);value+=s1[b]*s2[d]*mean
     for z in range(2):
      add(expected,key,'regret',z,chance*s1[b]*s2[d]*(values[z]-mean))
      add(expected,key,'average',z,chance*policy0(h)[a]*leaf_policy(h,c,a,b,d)[z])
    root_values.append(value)
   mean=sum(policy0(h)[a]*root_values[a] for a in range(2))
   for a in range(2):
    add(expected,root_key(h),'regret',a,chance*(root_values[a]-mean));add(expected,root_key(h),'average',a,chance*policy0(h)[a])
 # Private proposal is deliberately independent of updater cards. The second
 # opponent is drawn from its compatible remaining support, retaining its mass.
 proposals=[]
 for j,(one,w1) in enumerate(ranges[1]):
  mass=sum(w for two,w in ranges[2] if not one&two)
  for k,(two,w2) in enumerate(ranges[2]):
   if one&two:continue
   proposals.append((j,k,one|two,w1*w2/mass,mass))
 assert sum(p[3] for p in proposals)==1
 variants=['correct','omit-private-normalizer','omit-chance-correction','omit-inclusion','omit-prefix','omit-tail','opponent-weighted-average']
 results=[];eta=F(data['opponentExploration']);N=len(target)
 for batch in range(1,N+1):
  subsets=list(combinations(range(N),batch));inclusion=F(N,batch)
  for variant in variants:
   got=defaultdict(F);proposal_mass=F(0);zero_mass=F(0);trees=0
   for j,k,used,qprivate,normalizer in proposals:
    boards=sorted(deck-used);M=len(boards);chance_correction=F(M,M-2)
    for c in boards:
     branches=[]
     for a in range(2):
      sigma1=policy1(j,c,a);q1=tuple((1-eta)*p+eta/2 for p in sigma1);paths=[]
      for b,d in product(range(2),repeat=2):
       sigma2=policy2(k,c,a,b);q2=tuple((1-eta)*p+eta/2 for p in sigma2)
       paths.append((b,d,q1[b]*q2[d],sigma1[b]*sigma2[d]))
      branches.append(paths)
     for subset in subsets:
      active=[h for h in subset if not target[h][0]&used and c not in target[h][0]];prefix=qprivate/F(M)/len(subsets)
      if not active:zero_mass+=prefix
      for tree in product(*branches):
       qtree=math.prod(path[2] for path in tree);probability=prefix*qtree;proposal_mass+=probability;trees+=1
       for h in active:
        weight=target[h][1]*(normalizer if variant!='omit-private-normalizer' else 1)*(chance_correction if variant!='omit-chance-correction' else 1)*(inclusion if variant!='omit-inclusion' else 1);root_values=[]
        for a,(b,d,qreach,opponent_reach) in enumerate(tree):
         values,mean=leaf_values(h,j,k,c,a,b,d);key=leaf_key(h,c,a,b,d)
         regret_weight=weight*(opponent_reach/qreach if variant!='omit-prefix' else 1)
         average_weight=weight*policy0(h)[a]/qreach*(opponent_reach if variant=='opponent-weighted-average' else 1)
         for z in range(2):
          add(got,key,'regret',z,probability*regret_weight*(values[z]-mean));add(got,key,'average',z,probability*average_weight*leaf_policy(h,c,a,b,d)[z])
         root_values.append(mean*(opponent_reach/qreach if variant!='omit-tail' else 1))
        mean=sum(policy0(h)[a]*root_values[a] for a in range(2))
        for a in range(2):
         add(got,root_key(h),'regret',a,probability*weight*(root_values[a]-mean));add(got,root_key(h),'average',a,probability*weight*policy0(h)[a])
   assert proposal_mass==1
   keys=set(expected)|set(got);differences=[key for key in keys if got[key]!=expected[key]]
   if variant=='correct' or variant=='omit-inclusion' and batch==N:assert not differences,(batch,variant,len(differences))
   else:assert differences,(batch,variant,'falsification did not detect mutation')
   row={'batch':batch,'variant':variant,'status':'matched' if not differences else 'mutation-detected','entries':len(keys),'differentEntries':len(differences),'proposalMass':str(proposal_mass),'zeroSupportMass':str(zero_mass),'enumeratedProposalTrees':trees,'maximumAbsoluteError':str(max((abs(got[key]-expected[key]) for key in keys),default=F(0)))};results.append(row)
 # A correction can change the optimal root action, not just regret units.
 h=2;true_mass=F(0);true_gain=F(0);naive_mass=F(0);naive_gain=F(0)
 for j,k,used,qprivate,normalizer in proposals:
  for c in deck-used:
   if target[h][0]&used or c in target[h][0]:continue
   q=qprivate/F(len(deck-used));w=target[h][1]*F(2);payoff=-9 if j==0 else 4
   true_mass+=q*w*normalizer;true_gain+=q*w*normalizer*payoff;naive_mass+=q*w;naive_gain+=q*w*payoff
 true_ev=true_gain/true_mass;naive_ev=naive_gain/naive_mass;assert true_ev==F(-1,3) and naive_ev==F(5,11)
 assert world_mass==F(23,60)
 return {'status':'passed','unnormalizedCompatiblePrivateMass':str(world_mass),'fullPrivatePublicWorlds':len(worlds),'results':results,'privateNormalizerCounterexample':{'targetHandIndex':h,'correctFastActionEv':str(true_ev),'omittingNormalizerFastActionEv':str(naive_ev),'slowActionEv':'0','optimalActionFlips':True},'twoIterationAverageCounterexample':{'ownPolicies':['1/4','3/4'],'opponentPrefixReach':['0','1'],'canonicalOwnAverage':'1/2','opponentWeightedAverage':'3/4'},'qualifications':['Raw operator uses unnormalized product priors; common global joint normalization cancels in regret matching and each normalized own average.','Omitting a fixed chance/inclusion factor can be a common positive scale, so detecting raw-unit error is not by itself a strategy-bias proof.','Conditioning on any-valid samples without correction rescales the raw operator; explicit rejection/clock semantics still need implementation tests.','Frozen-policy expectation equality is not convergence, finite-budget accuracy, Holdem utility validation or production implementation verification.']}

mode=sys.argv[1];path=Path(sys.argv[2])
if mode=='prepare':
 assert not path.exists();path.mkdir(parents=True)
 data={'deck':list(range(8)),'ranges':[[{'cards':[0,1],'weight':'2/5'},{'cards':[2,3],'weight':'2/5'},{'cards':[0,3],'weight':'1/5'}],[{'cards':[2,4],'weight':'1/3'},{'cards':[5,6],'weight':'2/3'}],[{'cards':[1,7],'weight':'3/4'},{'cards':[3,6],'weight':'1/4'}]],'opponentExploration':'1/5','futurePublicCards':1,'updater':0,'batches':[1,2,3]}
 (path/'input.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8');parent=Path('output/solver-accuracy-rules-replay/progress-receipt-v1.json');assert sha(parent)=='23ed0123f38cf958ee2b7ddbddb94f96542572d56cdac5f61ac5108cce266e56'
 (path/'manifest.json').write_text(json.dumps({'schema':'riverlab.conditional-vector-expectation.v1','inputSha256':sha(path/'input.json'),'sourceSha256':sha(HERE),'baseReceiptSha256':sha(parent),'boundary':'Authored exact-rational operator/falsification test. Not a new poker strategy or broad verification certificate.'},indent=2),encoding='utf8');print(json.dumps({'protocol':str(path),'sha256':sha(path/'manifest.json')}))
elif mode=='run':
 out=Path(sys.argv[3]);assert not out.exists();out.mkdir(parents=True);m=json.loads((path/'manifest.json').read_text(encoding='utf8'));assert sha(HERE)==m['sourceSha256'] and sha(path/'input.json')==m['inputSha256'];result=run(json.loads((path/'input.json').read_text(encoding='utf8')));result['manifestSha256']=sha(path/'manifest.json');(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps(result))
else:raise ValueError('prepare or run required')

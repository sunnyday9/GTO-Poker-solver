from pathlib import Path
import json,random,itertools,hashlib
root=Path('output/solver-accuracy-adaptive-sampling/acceptance-preparation-v1');assert not root.exists();root.mkdir(parents=True);layouts=[]
plans=[{'id':'six-root151','n':6,'board':['As','Jd','8h','4c','2s'],'button':3,'wide':4,'rootCount':151,'wideCount':151,'stacks':[[5,6,4,5,4,6]],'payouts':[650,360,180,90,40,20]},
 {'id':'six-opponent211','n':6,'board':['Qc','Th','7d','5s','3c'],'button':1,'wide':0,'rootCount':2,'wideCount':211,'stacks':[[4,6,5,4,6,5]],'payouts':[650,360,180,90,40,20]},
 {'id':'five-uncertain8and65','n':5,'board':['Kd','Ts','8d','6c','2h'],'button':1,'wide':4,'rootCount':8,'wideCount':65,'stacks':[[5,4,6,5,6]],'payouts':[700,310,140,60,20]},
 {'id':'three-uncertain4and129','n':3,'board':['Ac','9h','7s','4d','2c'],'button':0,'wide':2,'rootCount':4,'wideCount':129,'stacks':[[8,10,9],[9,10,11],[10,12,11],[12,10,11]],'payouts':[1000,400,80]}]
for pi,plan in enumerate(plans):
 n=plan['n'];actor=(plan['button']+1)%n;rng=random.Random(598171+pi);deck=[r+s for r in '23456789TJQKA' for s in 'cdhs' if r+s not in plan['board']];rng.shuffle(deck);cursor=0;known=set(plan['board']);ranges=[[] for _ in range(n)]
 for p in range(n):
  if p in [actor,plan['wide']]:continue
  cards=deck[cursor:cursor+2];cursor+=2;known.update(cards);ranges[p]=[{'cards':cards,'weight':1}]
 pool=[c for c in deck if c not in known]
 for p,count in dict([(actor,plan['rootCount']),(plan['wide'],plan['wideCount'])]).items():
  pairs=list(itertools.combinations(pool,2));rng.shuffle(pairs);ranges[p]=[{'cards':list(cards),'weight':.25+.125*(i%7)} for i,cards in enumerate(pairs[:count])]
 for li,stacks in enumerate(plan['stacks']):
  fixture={'id':plan['id'],'stacks':stacks,'button':plan['button'],'smallBlind':1,'bigBlind':2,'ante':0,'board':plan['board'],'prefix':[],'ranges':ranges,'objective':'chip-ev','payouts':plan['payouts']};position={**{k:fixture[k] for k in ['stacks','button','smallBlind','bigBlind','ante','board','objective','payouts']},'street':'river','actions':[],'ranges':[','.join(''.join(h['cards'])+':'+str(h['weight']) for h in r) for r in ranges]};layouts.append({'scenario':plan['id'],'layout':li,'wideActor':plan['wide'],'fixture':fixture,'position':position})
(root/'layouts.json').write_text(json.dumps(layouts,indent=2)+'\n',encoding='utf8');print(json.dumps({'preparation':str(root),'layoutCount':len(layouts),'boundary':'Authored inputs; structural qualification only, no strategy outcome has been evaluated.'}))

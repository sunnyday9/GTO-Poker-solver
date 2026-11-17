"""Author the complete quality input/job denominator before any outcome."""
from pathlib import Path
import hashlib,json,random
out=Path('output/solver-accuracy-direct-response/draft-inputs-v1');assert not out.exists()
old_path=Path('output/solver-accuracy-root-index/matrix-v1/cases.json');old=json.loads(old_path.read_text())
seen=set();cases=[]
for c in old:
 if c['evaluationKind']!='finite' or c['id'] in seen:continue
 seen.add(c['id']);cases.append({'id':c['id'],'cohort':'exposed-development' if c['id'].startswith('fresh-root65') else 'exposed-regression','fixture':c['fixture'],'position':c['position'],'originalSlot':old.index(c)})
assert len(cases)==8
cases.sort(key=lambda c:(not c['id'].startswith('fresh-root65'),c['id']))
rng=random.Random(1601162701);deck=[r+s for r in '23456789TJQKA' for s in 'cdhs']
settings=[([6,8,7],1,[],'chip-ev'),([7,8,9],0,['r:4','call','call'],'chip-ev'),([7,6,9],2,[],'icm'),([8,9,7],1,['r:4','call','call'],'icm'),([4,5,6,5],2,[],'chip-ev'),([5,6,4,6],3,[],'icm')]
for index,(stacks,button,prefix,objective) in enumerate(settings):
 board=rng.sample(deck,5);available=[c for c in deck if c not in board];ranges=[]
 for p in range(len(stacks)):
  hands=[];keys=set()
  while len(hands)<3:
   cards=rng.sample(available,2);key=tuple(sorted(cards))
   if key in keys:continue
   keys.add(key);hands.append({'cards':cards,'weight':rng.randint(1,7)/7})
  ranges.append(hands)
 payouts=([100,55,0] if len(stacks)==3 else [100,60,30,0]) if objective=='icm' else []
 f={'id':f'fresh-direct-response-{index}-{len(stacks)}-{objective}','stacks':stacks,'button':button,'smallBlind':1,'bigBlind':2,'ante':0,'board':board,'prefix':prefix,'ranges':ranges,'objective':objective,'payouts':payouts,'bettingRules':'contestable-increment-v2'}
 position={'street':'river','stacks':stacks,'button':button,'smallBlind':1,'bigBlind':2,'ante':0,'board':board,'actions':prefix,'ranges':[' '.join(''.join(h['cards'])+':'+str(h['weight']) for h in r) for r in ranges],'objective':objective,'payouts':payouts,'bettingRules':'contestable-increment-v2'}
 cases.append({'id':f['id'],'cohort':'fresh-acceptance','fixture':f,'position':position})
jobs=[]
for ci,c in enumerate(cases):
 for ms in [5000,60000]:jobs.append({'case':ci,'method':'population','initial':'uniform','budgetMs':ms,'timingKind':'cold-algorithm','seed':195701})
 for seed in [195701,196798]:jobs.append({'case':ci,'method':'actual-v9','initial':'production-average','budgetMs':5000,'timingKind':'training-budget-plus-separate-evaluation','seed':seed})
witness_slot=3;w=old[witness_slot];assert w['id']=='fresh-root65-three-river-chip-ev'
checkpoint=Path('output/solver-accuracy-root-index')/(w['phase']+'-results-v1')/'artifacts'/f'slot-{witness_slot:03}'/'trainer-state.json.gz'
warm_case=next(i for i,c in enumerate(cases) if c['id']==w['id'])
for output in ['average','current']:
 for ms in [5000,60000]:jobs.append({'case':warm_case,'method':'population','initial':'historical-'+output,'budgetMs':ms,'timingKind':'warm-start-extra-work-original-training-excluded','seed':w['seed'],'originalSlot':witness_slot,'checkpoint':checkpoint.as_posix(),'checkpointSha256':hashlib.sha256(checkpoint.read_bytes()).hexdigest()})
for i,j in enumerate(jobs):j['job']=i
assert len(cases)==14 and len(jobs)==60
out.mkdir(parents=True)
for name,data in [('cases.json',cases),('jobs.json',jobs),('witness.json',w)]: (out/name).write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
manifest={'schema':'direct-response-input-draft-v1','cases':len(cases),'jobs':len(jobs),'freshCases':6,'upstreamCasesSha256':hashlib.sha256(old_path.read_bytes()).hexdigest(),'inputAuthoringSeed':1601162701,'candidateOutcomesObserved':False,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'boundary':'Inputs only; no fixture was evaluated or tuned. Final protocol must bind all runner sources and gates before outcomes.'}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps(manifest),flush=True)

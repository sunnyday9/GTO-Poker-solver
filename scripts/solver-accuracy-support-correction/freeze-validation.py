from pathlib import Path
import datetime,hashlib,json,shutil,random,itertools
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
root=Path('output/solver-accuracy-support-correction');out=root/'validation-v1';assert not out.exists();out.mkdir(parents=True)
old=json.loads(Path('output/solver-accuracy-baselines/positive-development-v1/cases.json').read_text());exposed=[c for c in old if c['method']=='v6' and c['maxMs']==5000 and c.get('fixture')];broad=[c for c in old if c['method']=='v6' and c['maxMs']==5000 and not c.get('fixture')];cases=[]
for c in exposed:
 for ms in [5000,60000]:
  for method in ['v6','v7']:cases.append({**c,'cohort':'exposed','method':method,'maxMs':ms,'maxUpdates':100000 if ms==5000 else 1000000})
for variant,board,stacks,button,wide in [(0,['Ah','Td','8c','6s','3d'],[5,4,6,5,6,4],4,73),(1,['Kh','Jd','9c','5s','2h'],[6,5,4,6,4,5],0,96)]:
 rng=random.Random(362517+variant);actor=(button+1)%6;wideActor=actor if variant==0 else (actor+2)%6;deck=[r+s for r in '23456789TJQKA' for s in 'cdhs' if r+s not in board];rng.shuffle(deck);cursor=0;ranges=[];known=set(board)
 for p in range(6):
  if p==wideActor:ranges.append([]);continue
  count=2 if variant==1 and p==actor else 1;hands=[]
  for i in range(count):
   cards=deck[cursor:cursor+2];cursor+=2;known.update(cards);hands.append({'cards':cards,'weight':.625 if i==0 else .375})
  ranges.append(hands)
 pairs=list(itertools.combinations([c for c in deck if c not in known],2));rng.shuffle(pairs);ranges[wideActor]=[{'cards':list(pair),'weight':.25+.125*(i%7)} for i,pair in enumerate(pairs[:wide])]
 for objective in ['chip-ev','icm']:
  name=f'acceptance-supported-outcome-{variant}-{objective}';fixture={'id':name,'stacks':stacks,'button':button,'smallBlind':1,'bigBlind':2,'ante':0,'board':board,'prefix':[],'ranges':ranges,'objective':objective,'payouts':[470,285,160,85,35,15]};position={**{k:fixture[k] for k in ['stacks','button','smallBlind','bigBlind','ante','board','objective','payouts']},'street':'river','actions':[],'ranges':[','.join(''.join(h['cards'])+':'+str(h['weight']) for h in r) for r in ranges]}
  for seed in [72211,72223]:
   for method in ['v6','v7']:cases.append({'id':name,'fixture':fixture,'position':position,'cohort':'acceptance','method':method,'seed':seed,'maxMs':5000,'maxUpdates':100000})
for c in broad:
 for method in ['v6','v7']:cases.append({**c,'cohort':'broad-execution','method':method,'maxMs':5000,'maxUpdates':100000})
(out/'cases.json').write_text(json.dumps(cases,indent=2)+'\n',encoding='utf8');shutil.copyfile('output/solver-accuracy-baselines/development-v1/probes.json',out/'probes.json')
paths=[p for folder in ['src','tests','scripts/solver-accuracy-support-correction'] for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts]+[Path(p) for p in ['scripts/solver-accuracy-rules-replay/reference.ts','scripts/independent-evaluation/river-reference.ts','scripts/independent-multiway-evaluation/reference.ts','package.json','package-lock.json','docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json','docs/adr/0009-positive-support-outcome-averages.md']];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
legacy={};pre=root/'prechange-v6-v1';m=json.loads((pre/'manifest.json').read_text())
for name,digest in m['sourceHashes'].items():
 if name.startswith('src/'):
  src=pre/'source'/name;assert sha(src)==digest;dst=out/'legacy'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);legacy[name]=digest
manifest={'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'legacySourceHashes':legacy,'casesSha256':sha(out/'cases.json'),'probesSha256':sha(out/'probes.json'),'priorReceiptSha256':sha(Path('output/solver-accuracy-baselines/progress-receipt-v1.json')),'sourceScopeSha256':sha(Path('docs/validation/practice-candidate-scope-supported-outcome-2026-11-15-v7-v1.json')),'gates':{'maximumUnilateralGainFraction':.01,'scale':'root pot for chips; total payouts for ICM','allFailedAndResourceRowsRetained':True},'limits':{'nodeHeapMB':2048,'maxRows':250000,'maxVisitsOutcome':512,'independentPublicNodes':250000,'independentWorlds':4096,'childTimeoutSeconds':180},'coldBudget':'Compile/constructor/updates included; startup, source validation, independent evaluation/probes and serialization excluded. Offline60s is separate from unchanged5sdefault.','boundary':'Frozen before outcomes. Fresh finite river variations specifically exercise>64support outcome branch, with73/192worlds and two seeds. They do not establish broad hidden ranges for every player or all-street accuracy. Older exposed failures and broad ungraded probes retained. Historical v6 source runs separately.'};(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'slots':len(cases)}))

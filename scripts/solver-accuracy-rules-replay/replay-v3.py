from pathlib import Path
import hashlib,json,sys,time,traceback
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=Path(sys.argv[1]);out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'))
m=read(source/'manifest.json');assert sha(source/'fixtures.json')==m['fixturesSha256'] and sha(source/'traces.json')==m['tracesSha256']
for path,h in m['sourceHashes'].items():assert sha(Path(path))==h,path
install_path=Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json');assert sha(install_path)==m['oracleInstallReceiptSha256'];install=read(install_path);sys.path.insert(0,install['target'])
assert sha(Path('output/solver-accuracy-broad/pokerkit-research-v1')/install['wheel'])==m['oracleWheelSha256']
from pokerkit import Automation as A,Mode,NoLimitTexasHoldem,StandardHighHand,Card
AUTOS=(A.ANTE_POSTING,A.BET_COLLECTION,A.BLIND_OR_STRADDLE_POSTING)

def equal(actual,expected,what):
 if actual!=expected:raise AssertionError(json.dumps({'field':what,'actual':actual,'expected':expected}))

def replay(f,t,progress):
 started=time.monotonic();c=f['config'];n=len(c['stacks']);order=[(c['button']+1+i)%n for i in range(n)] if n>2 else [1-c['button'],c['button']];to_pk={local:p for p,local in enumerate(order)}
 local=lambda values:[values[to_pk[i]] for i in range(n)]
 s=NoLimitTexasHoldem.create_state(AUTOS,True,c['ante'],(c['smallBlind'],c['bigBlind']),c['bigBlind'],[c['stacks'][i] for i in order],n,mode=Mode.TOURNAMENT)
 for p,i in enumerate(order):s.deal_hole(''.join(f['holes'][i]),player_index=p)
 steps=0;queries=0;observations=[];pots_before_kill=None
 def show_all():
  while s.can_show_or_muck_hole_cards():s.show_or_muck_hole_cards(True)
 def deal_to(visible):
  while len(s.board_cards)<visible:
   assert s.actor_index is None,'Board advanced with pending actor'
   show_all();s.burn_card('??');start=len(s.board_cards);end=3 if start==0 else start+1;s.deal_board(''.join(f['board'][start:end]))
 def compare(before):
  nonlocal queries
  deal_to([0,3,4,5][before['street']]);equal(None if s.actor_index is None else order[s.actor_index],before['actor'],'actor');equal(s.street_index,before['street'],'street');equal(local(s.stacks),before['remaining'],'remaining');equal(local(s.bets),before['bets'],'live-bets');equal(local([not v for v in s.statuses]),before['folded'],'folded');equal(s.checking_or_calling_amount,before['call'],'call');equal(s.min_completion_betting_or_raising_to_amount,before['minimum'],'minimum-raise');equal(s.max_completion_betting_or_raising_to_amount,before['maximum'],'maximum-raise')
  equal(s.can_complete_bet_or_raise_to(),before['canRaise'],'can-raise')
  for amount in range(before['queryMaximum']+1):
   expected=any(a<=amount<=b for a,b in before['legalRaiseIntervals']);equal(s.can_complete_bet_or_raise_to(amount),expected,'integer-raise-'+str(amount));queries+=1;progress['integerRaiseQueries']=queries
  assert s.can_check_or_call()
  if before['call']>0:assert s.can_fold()
 for entry in t['steps']:
  progress['step']=steps;before=entry['before'];compare(before);action=entry['action']
  if action=='fold':op=s.fold()
  elif action in ('call','check'):op=s.check_or_call();equal(op.amount,entry['paid'],'paid')
  else:op=s.complete_bet_or_raise_to(int(action[2:]));equal(op.amount-before['bets'][before['actor']],entry['paid'],'paid')
  steps+=1;progress['decisions']=steps
 # Before automated hand killing the original pot eligibility remains visible.
 pots_before_kill=[{'amount':p.amount,'eligible':sorted(order[i] for i in p.player_indices)} for p in s.pots]
 if sum(s.statuses)==1:
  winner=next(i for i in range(n) if s.statuses[i]);contributions=[-v for v in s.payoffs];refund=max(0,contributions[winner]-max(v for i,v in enumerate(contributions) if i!=winner));pots_before_kill=[{'amount':sum(contributions)-refund,'eligible':[order[winner]]}]
  progress['foldPotAccounting']={'nativePayoffs':list(s.payoffs),'nativeLiveBets':list(s.bets),'refund':refund,'contested':sum(contributions)-refund}
 if sum(not v for v in t['terminal']['folded'])>1:deal_to(5)
 def mass(pots):
  result={}
  for p in pots:
   key=','.join(map(str,sorted(p['eligible'])));result[key]=result.get(key,0)+p['amount']
  return result
 expected_pots=[p for p in t['settlement']['pots'] if not p['refund']]
 equal(mass(pots_before_kill),mass(expected_pots),'pot-eligible-mass')
 # Rank from the independent package on fixed authored cards, including hands
 # the package may already have mucked. No production rank values enter here.
 ranks=[StandardHighHand.from_game(Card.parse(''.join(h)),Card.parse(''.join(f['board']))) for h in f['holes']]
 for p in expected_pots:
  high=max(ranks[i] for i in p['eligible']);equal(sorted(i for i in p['eligible'] if ranks[i]==high),sorted(p['winners']),'pot-winners')
 show_all()
 while s.can_kill_hand():s.kill_hand()
 while s.can_push_chips():s.push_chips()
 while s.can_pull_chips():s.pull_chips()
 equal(s.status,False,'hand-finished');actual=local(s.stacks);equal(sum(actual),sum(c['stacks']),'conservation')
 odd=bool(t['oddChipPots']);settlement={'status':'unsupported-odd-chip-convention' if odd else 'matched','actual':actual,'expected':t['settlement']['stacks']}
 if not odd:equal(actual,t['settlement']['stacks'],'terminal-stacks')
 return {'id':f['id'],'status':'matched-with-unsupported-settlement' if odd else 'matched','decisions':steps,'integerRaiseQueries':queries,'pots':pots_before_kill,'settlement':settlement,'elapsedSeconds':time.monotonic()-started}

fixtures=read(source/'fixtures.json');traces={t['id']:t for t in read(source/'traces.json')};results=[]
for f in fixtures:
 t=traces[f['id']];progress={'decisions':0,'integerRaiseQueries':0}
 try:
  assert t['status']=='exported',t
  row=replay(f,t,progress)
 except Exception as error:
  row={'id':f['id'],'status':'expected-semantic-mismatch' if 'incomplete-big-blind' in f['excluded'] else 'mismatch','error':str(error),'traceback':traceback.format_exc(),'excluded':f['excluded'],'progress':progress}
 results.append(row);(out/(f['id']+'.json')).write_text(json.dumps(row,indent=2),encoding='utf8');print(json.dumps(row),flush=True)
report={'schema':'riverlab.independent-rules-replay-results.v1','manifestSha256':sha(source/'manifest.json'),'expected':len(fixtures),'results':results,'counts':{status:sum(r['status']==status for r in results) for status in sorted({r['status'] for r in results})},'boundary':m['boundary']}
(out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf8');sys.exit(1 if any(r['status']=='mismatch' for r in results) else 0)

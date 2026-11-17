def declared_scale(case):
 """Independent accounting for the three declared no-fold/no-all-in roots.

 This intentionally rejects other prefixes rather than guessing a poker
 replay implementation. ICM scale is the declared total payout pool.
 """
 p=case['position']
 if p['objective']=='icm':return sum(p['payouts'])
 left=list(p['stacks']);n=len(left);paid=[0]*n;bets=[0]*n
 def post(actor,amount,live):
  value=min(left[actor],amount);left[actor]-=value;paid[actor]+=value
  if live:bets[actor]+=value
 for actor in range(n):post(actor,p['ante'],False)
 sb=p['button']if n==2 else(p['button']+1)%n;bb=(sb+1)%n;post(sb,p['smallBlind'],True);post(bb,p['bigBlind'],True);actor=p['button']if n==2 else(bb+1)%n;current=p['bigBlind']
 for action in p['actions']:
  if action.startswith('r:'):target=int(action[2:]);assert target>current;amount=target-bets[actor];current=target
  elif action=='call':amount=current-bets[actor];assert amount>0
  elif action=='check':amount=0;assert current<=bets[actor]
  else:raise AssertionError('Root accounting scope excludes folds')
  assert 0<=amount<left[actor],'Root accounting scope excludes all-ins';left[actor]-=amount;paid[actor]+=amount;bets[actor]+=amount;actor=(actor+1)%n
 if p['street']!='preflop':assert p['street']=='flop'and len(p['actions'])==n and all(b==current for b in bets)
 return sum(paid)

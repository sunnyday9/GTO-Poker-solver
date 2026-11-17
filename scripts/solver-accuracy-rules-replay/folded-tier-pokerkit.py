from pathlib import Path
import hashlib,json,sys
source=Path(sys.argv[1]);out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'))
receipt=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'));sys.path.insert(0,receipt['target'])
from pokerkit import Automation as A,Mode,NoLimitTexasHoldem
r=read(source/'reproduction.json');f=r['fixture'];c=f['config'];n=len(c['stacks']);order=[(c['button']+1+i)%n for i in range(n)]
s=NoLimitTexasHoldem.create_state((A.ANTE_POSTING,A.BET_COLLECTION,A.BLIND_OR_STRADDLE_POSTING),True,c['ante'],(c['smallBlind'],c['bigBlind']),c['bigBlind'],[c['stacks'][i] for i in order],n,mode=Mode.TOURNAMENT)
for p,i in enumerate(order):s.deal_hole(''.join(f['holes'][i]),player_index=p)
for step in r['actions']:
 assert order[s.actor_index]==step['actor'];a=step['action']
 if a=='fold':s.fold()
 elif a in ('call','check'):s.check_or_call()
 else:s.complete_bet_or_raise_to(int(a[2:]))
pots=[{'amount':p.amount,'eligible':sorted(order[i] for i in p.player_indices)} for p in s.pots]
while len(s.board_cards)<5:
 while s.can_show_or_muck_hole_cards():s.show_or_muck_hole_cards(True)
 s.burn_card('??');start=len(s.board_cards);end=3 if not start else start+1;s.deal_board(''.join(f['board'][start:end]))
while s.can_show_or_muck_hole_cards():s.show_or_muck_hole_cards(True)
while s.can_kill_hand():s.kill_hand()
while s.can_push_chips():s.push_chips()
while s.can_pull_chips():s.pull_chips()
actual=[s.stacks[order.index(i)] for i in range(n)];assert actual==f['independentlyExpected'];result={'status':'reproduced-local-defect' if actual!=r['local']['stacks'] else 'local-fixed','nativePokerKitPots':pots,'nativePokerKitStacks':actual,'localStacks':r['local']['stacks'],'expected':f['independentlyExpected'],'productionSourceSha256':r['sourceSha256'],'inputSha256':hashlib.sha256((source/'reproduction.json').read_bytes()).hexdigest(),'boundary':'One authored equal-entitlement pot; independent native package agrees with whole-pot arithmetic. Source rules interpretation is separately documented.'};(out/'report.json').write_text(json.dumps(result,indent=2),encoding='utf8');print(json.dumps(result))

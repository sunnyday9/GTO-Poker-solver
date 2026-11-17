"""Independent BR test of the simultaneous-flop quotient and its ordered lift."""
from pathlib import Path
import copy,hashlib,itertools,json,sys,time
receipt=json.loads(Path('output/solver-accuracy-broad/oracle-install-v1/receipt.json').read_text(encoding='utf8'));sys.path.insert(0,receipt['runtime'])
from open_spiel.python.algorithms import exploitability
from oracle_game import PortableGame,FrozenPolicy,OwnPublicObserver

class FlopObserver(OwnPublicObserver):
 def __init__(self,canonical):super().__init__();self.canonical=canonical
 def string_from(self,state,player):
  if state.world is None:return 'undealt'
  data=state.get_game().data;world=data['worlds'][state.world];board=world['board']
  if self.canonical:board=sorted(board[:3])+board[3:]
  return json.dumps([player,sorted(world['holes'][player]),board,data['nodes'][state.node]['history']],separators=(',',':'))
class FlopGame(PortableGame):
 def __init__(self,data,canonical):self.canonical=canonical;super().__init__(data)
 def make_py_observer(self,iig_obs_type=None,params=None):return FlopObserver(self.canonical)

source=Path('output/solver-accuracy-broad/oracle-export-v1/artifacts');manifest=json.loads((source/'manifest.json').read_text(encoding='utf8'));item=next(c for c in manifest['cases'] if '3way' in c['file']);path=source/item['file']
assert hashlib.sha256(path.read_bytes()).hexdigest()==item['sha256']
original=json.loads(path.read_text(encoding='utf8'));out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
results=[]
for canonical in [False,True]:
 data=copy.deepcopy(original);orders=[list(p)+data['board'][3:] for p in itertools.permutations(data['board'][:3])]
 data['worlds']=[dict(w,probability=w['probability']/6,board=b) for w in original['worlds'] for b in orders]
 data['policy']={}
 for key,frequencies in original['policy'].items():
  p,own,_,history=json.loads(key)
  for b in orders:
   observation=sorted(b[:3])+b[3:] if canonical else b
   data['policy'][json.dumps([p,own,observation,history],separators=(',',':'))]=frequencies
 game=FlopGame(data,canonical);started=time.monotonic();result=exploitability.nash_conv(game,FrozenPolicy(game),return_only_nash_conv=False,use_cpp_br=False)
 gains=list(map(float,result.player_improvements));error=max(abs(a-b) for a,b in zip(gains,original['expected']['gains']));assert error<1e-9,error
 row={'observation':'quotient' if canonical else 'ordered-lift-with-order-conditioned-BR','status':'passed','gains':gains,'maxError':error,'worlds':len(data['worlds']),'chanceMass':sum(w['probability'] for w in data['worlds']),'elapsedSeconds':time.monotonic()-started};assert abs(row['chanceMass']-1)<1e-12
 results.append(row);print(json.dumps(row),flush=True)
(out/'report.json').write_text(json.dumps({'status':'passed','inputSha256':item['sha256'],'results':results,'originalGains':original['expected']['gains'],'boundary':'Exact OpenSpiel BR over one authored weighted three-player river graph lifted over all six flop orders, with arbitrary presentation-conditioned responder. Tests invariant-profile quotient, not arbitrary order-conditioned opponents or full NLHE rules.'},indent=2),encoding='utf8')

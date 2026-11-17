from pathlib import Path
import hashlib,json,sys,time
receipt=json.loads(Path('output/solver-accuracy-broad/oracle-install-v1/receipt.json').read_text(encoding='utf8'));sys.path.insert(0,receipt['runtime'])
from open_spiel.python.algorithms import exploitability
from oracle_game import PortableGame,FrozenPolicy
source=Path(sys.argv[1]);out=Path(sys.argv[2])
if out.exists():raise RuntimeError('Never overwrite oracle cross-check')
out.mkdir(parents=True);manifest=json.loads((source/'manifest.json').read_text(encoding='utf8'));results=[]
for item in manifest['cases']:
 path=source/item['file']
 if hashlib.sha256(path.read_bytes()).hexdigest()!=item['sha256']:raise RuntimeError('Portable input drift')
 data=json.loads(path.read_text(encoding='utf8'));game=PortableGame(data);strategy=FrozenPolicy(game);started=time.monotonic()
 # Chance world identity must not appear in the information-state key.
 root=game.new_initial_state();groups={}
 for w,_ in root.chance_outcomes():
  s=root.child(w);key=s.information_state_string(s.current_player());expected=data['nodes'][s.node]['information']
  if key!=expected:raise RuntimeError('Information-state privacy/mapping mismatch')
  groups.setdefault(key,[]).append(w)
 if len(data['worlds'])>1 and not any(len(v)>1 for v in groups.values()):raise RuntimeError('No hidden opponent worlds share an information set')
 result=exploitability.nash_conv(game,strategy,return_only_nash_conv=False,use_cpp_br=False)
 gains=list(map(float,result.player_improvements));error=max(abs(a-b) for a,b in zip(gains,data['expected']['gains']))
 if error>1e-9:raise RuntimeError('Independent OpenSpiel BR mismatch: '+str(error))
 row={'id':data['id'],'status':'passed','players':data['players'],'gains':gains,'expectedGains':data['expected']['gains'],'maxError':error,'nashConv':float(result.nash_conv),'originalGrade':data['originalGrade'],'elapsedSeconds':time.monotonic()-started,'rootHiddenInformationGroups':len(groups)}
 results.append(row);(out/(data['id']+'.json')).write_text(json.dumps(row,indent=2),encoding='utf8');print(json.dumps(row),flush=True)
(out/'report.json').write_text(json.dumps({'status':'passed','results':results,'inputManifestSha256':hashlib.sha256((source/'manifest.json').read_bytes()).hexdigest(),'oracleVersion':'open-spiel2.0.2','boundary':'Independent generic exact information-respecting n-player BR over authored portable game graphs. Does not independently validate NLHE rules or full-range games; Windows wheel has no UniversalPoker.'},indent=2),encoding='utf8')

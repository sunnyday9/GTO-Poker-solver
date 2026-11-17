from pathlib import Path
import hashlib,importlib.metadata,json,sys
receipt=json.loads(Path('output/solver-accuracy-broad/oracle-install-v1/receipt.json').read_text(encoding='utf8'));runtime=Path(receipt['runtime']);sys.path.insert(0,str(runtime))
import pyspiel
from open_spiel.python import policy
from open_spiel.python.algorithms import exploitability
target=Path('output/solver-accuracy-broad/oracle-probe-v1.json')
if target.exists():raise RuntimeError('Never overwrite oracle probe')
games=pyspiel.registered_names();results=[]
for players in [2,3]:
 game=pyspiel.load_game('kuhn_poker',{'players':players});p=policy.TabularPolicy(game);value=exploitability.nash_conv(game,p,return_only_nash_conv=False)
 results.append({'game':str(game),'players':players,'nashConv':float(value.nash_conv),'playerImprovements':list(value.player_improvements)})
metadata={d.metadata['Name']:d.version for d in importlib.metadata.distributions(path=[str(runtime)])}
module=Path(pyspiel.__file__);result={'status':'loaded','runtime':str(runtime),'module':str(module),'moduleSha256':hashlib.sha256(module.read_bytes()).hexdigest(),'distributions':metadata,'universalPokerAvailable':'universal_poker'in games,'games':games,'uniformKuhn':results,'boundary':'Oracle runtime availability and generic n-player BR smoke only; poker mapping not yet qualified.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({k:v for k,v in result.items() if k!='games'}))

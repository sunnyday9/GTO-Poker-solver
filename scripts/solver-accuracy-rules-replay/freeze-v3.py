from pathlib import Path
import datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source=Path('output/solver-accuracy-rules-replay/protocol-v2');out=Path('output/solver-accuracy-rules-replay/protocol-v3');assert not out.exists();out.mkdir(parents=True)
for name in ['fixtures.json','traces.json']:shutil.copyfile(source/name,out/name)
m=json.loads((source/'manifest.json').read_text(encoding='utf8'));assert all(sha(Path(p))==h for p,h in m['sourceHashes'].items())
del m['sourceHashes']['scripts/solver-accuracy-rules-replay/replay-v2.py'];m['sourceHashes']['scripts/solver-accuracy-rules-replay/replay-v3.py']=sha(Path('scripts/solver-accuracy-rules-replay/replay-v3.py'))
m.update(frozenAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),previousProtocol={'path':str(source/'manifest.json'),'sha256':sha(source/'manifest.json')},reason='Exposed adapter correction: sole-winner contestable pot equals native net contributions less native unmatched excess. PokerKit may keep winner live bets and delay refunds until pushing. Track prefix check counts on mismatch. All original production traces unchanged.')
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n',encoding='utf8');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json')}))

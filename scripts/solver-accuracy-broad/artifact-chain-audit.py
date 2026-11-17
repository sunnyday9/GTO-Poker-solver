from pathlib import Path
import hashlib,json
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
target=Path('output/solver-accuracy-broad/artifact-chain-audit-v1.json');assert not target.exists()
receipts=[('output/solver-accuracy-next/final-delivery-receipt.json','85208bcb682a92308fbc00076a4caa3d5eea947c2bd4bb0b1b3eb53ae7171ed2'),('output/solver-accuracy-texas/final-delivery-receipt.json','bc98ae6d5225471698cb34664b22d230edd5448e250f162d8b77aa645615e32e')];union={};rows=[]
for name,expected in receipts:
 path=Path(name);assert sha(path)==expected;receipt=json.loads(path.read_text(encoding='utf8'))
 for filename,entry in receipt['artifacts'].items():
  assert sha(Path(filename))==entry['sha256'],filename
  if filename in union:assert union[filename]==entry['sha256']
  union[filename]=entry['sha256']
 rows.append({'receipt':name,'sha256':expected,'unchangedArtifacts':len(receipt['artifacts'])})
result={'status':'passed','receipts':rows,'uniqueUnchangedArtifacts':len(union),'boundary':'Historical artifact byte identity; intentionally changed maintained source files are checked against the new candidate instead.'};target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps(result))

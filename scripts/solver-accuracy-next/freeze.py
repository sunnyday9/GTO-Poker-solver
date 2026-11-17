"""Freeze an append-only convergence protocol from the authored previous fixtures."""
from pathlib import Path
import hashlib,json,shutil,sys,datetime
root=Path.cwd();target=Path(sys.argv[1]);mode=sys.argv[2] if len(sys.argv)>2 else 'pilot'
if target.exists(): raise RuntimeError('Never overwrite protocol')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
receipt_path=Path('output/texas-repair/final-delivery-receipt.json')
receipt=json.loads(receipt_path.read_text(encoding='utf8'))
drift=[p for p,h in receipt['frozenSourceHashes'].items() if sha(Path(p))!=h]
if mode=='pilot' and drift: raise RuntimeError('Unexpected pre-measurement source drift '+str(drift))
target.mkdir(parents=True)
source_hashes={}
for p in receipt['frozenSourceHashes']:
 destination=target/'source'/p;destination.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,destination);source_hashes[p]=sha(destination)
entry=Path('scripts/solver-accuracy-next/measure.ts');destination=target/'source'/entry;destination.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(entry,destination);source_hashes[entry.as_posix()]=sha(destination)
old=Path('output/texas-repair/validation-v3');old_manifest=json.loads((old/'manifest.json').read_text(encoding='utf8'));reference_hashes={}
for p,h in old_manifest['referenceSources'].items():
 src=old/'reference'/p
 if sha(src)!=h:raise RuntimeError('Evaluator drift')
 dst=target/'reference'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);reference_hashes[p]=h
shutil.copyfile(Path(sys.argv[4]) if len(sys.argv)>4 else old/'cases.json',target/'cases.json')
slots=[]
for seconds in ([5,15,60] if mode=='pilot' else [300]):
 for case in ['fresh-flop-queen-dry-asymmetric','fresh-flop-nine-draw-asymmetric']:
  for seed in [7951,13007]:slots.append({'id':f'{case}-s{seconds}-seed{seed}','caseId':case,'budget':{'maxMs':seconds*1000,'maxUpdates':100000,'maxInformationSets':250000,'seed':seed}})
manifest={'schema':'riverlab.convergence.v1','frozenAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'mode':mode,'previousReceiptSha256':sha(receipt_path),'preMeasurementSourceDrift':drift,'sourceHashes':source_hashes,'referenceHashes':reference_hashes,'casesSha256':sha(target/'cases.json'),'slots':slots,'maxWorlds':2000000,'maxGainFractionPot':.01,'boundary':'Exposed development games; exact private-information-respecting BR in matched finite games. Full-chance seeds are timing repeats, not independent random trajectories. Ordinary practice and broad preflop/multiway accuracy remain unverified.'}
if len(sys.argv)>3:
 manifest['slots']=json.loads(Path(sys.argv[3]).read_text(encoding='utf8'))
 manifest['slotPlanSha256']=sha(Path(sys.argv[3]))
(target/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
print(json.dumps({'protocol':str(target),'slots':len(manifest['slots']),'manifestSha256':sha(target/'manifest.json'),'sourceDrift':drift}))

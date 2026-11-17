from pathlib import Path
import datetime,hashlib,json,os,shutil
root=Path('output/solver-accuracy-public-context');out=root/'parent-check-v1';assert not out.exists();out.mkdir(parents=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
parent=Path('output/solver-accuracy-contested-betting/progress-receipt-v1.json');assert sha(parent)=='0f9f20161746b16a36a8781cae5b982f52b00986394904aea532055cda44c9a7';r=json.loads(parent.read_text(encoding='utf8'))
for n,h in r['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
for n,v in r['preservationAudit']['historicalPathResolutions'].items():assert sha(Path(v['preservedAt']))==v['historicalSha256'] and sha(Path(n))==v['liveSha256']
# Historical input is supplied explicitly; never discover another user's caches.
nav=Path(os.environ['RIVERLAB_HISTORICAL_GRAPH_DIR']);shutil.copytree(nav,out/'navigation-copy/graphify-out')
(out/'report.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'passed','parentReceiptSha256':sha(parent),'parentSourceFilesUnchanged':len(r['sourceHashes']),'historicalLiveSourceExceptionsPreserved':r['preservationAudit']['historicalPathResolutions'],'navigation':'Fresh mutable Ctemp copy only. Old partial graph, prepathqualified IDs, query253nodes truncated47of253; no source authority or accuracy evidence. Token budget1600. Vocabulary selection general solver policy outcome public state information.','previousGoalTurn':'progress','ownerDataUsed':False,'visibleAppsUsed':False},indent=2)+'\n',encoding='utf8');print(json.dumps({'status':'passed','parentSources':len(r['sourceHashes'])}))

from pathlib import Path
import hashlib,json,os,re,shutil,tempfile
root=Path('output/solver-accuracy-root-index');out=root/'preflight-v1'
assert not out.exists()
parent=Path('output/solver-accuracy-branch-sampling/progress-receipt-v1.json')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(parent)=='d901d9895406fb50f1dff5e901dd6a7d407a643aa5891a3e6592e38d64bb4171'
r=json.loads(parent.read_text(encoding='utf8'));assert len(r['sourceHashes'])==662
for n,h in r['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
assert r['goalComplete'] is False and r['productionChanged'] is False
for n in ['output/solver-accuracy-branch-sampling/matrix-v1/manifest.json','output/solver-accuracy-branch-sampling/analysis-v1/report.json','output/solver-accuracy-branch-sampling/replay-v1/report.json']:
 assert sha(Path(n))==r['artifacts'][n]['sha256']
nav=Path(tempfile.mkdtemp(prefix='riverlab-root-index-nav-'))
# Historical input is supplied explicitly; never discover another user's caches.
shutil.copytree(Path(os.environ['RIVERLAB_HISTORICAL_GRAPH_DIR']),nav/'graphify-out')
data=json.loads((nav/'graphify-out/graph.json').read_text(encoding='utf8'));vocab=set()
for n in data['nodes']:
 for c in re.findall(r'[^\W\d_]+',n.get('label','')or'',re.UNICODE):
  for p in re.findall(r'[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+',c)or[c]:
   if 3<=len(p)<=30:vocab.add(p.lower())
(nav/'graphify-out/.vocab.txt').write_text('\n'.join(sorted(vocab)),encoding='utf8')
out.mkdir(parents=True)
report={'parentReceiptSha256':sha(parent),'parentSourceFilesUnchanged':662,'parentArtifactCount':len(r['artifacts']),'navigation':str(nav),'nodes':len(data['nodes']),'relevantVocabulary':sorted(vocab&{'external','outcome','sampling','cfr','node','state','policy','chance','random','index'}),'boundary':'Old partial graph copy only; current direct source is authoritative. All parent artifacts will be revalidated before final lineage seal; selected matrix/audit/replay evidence already matches.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report))

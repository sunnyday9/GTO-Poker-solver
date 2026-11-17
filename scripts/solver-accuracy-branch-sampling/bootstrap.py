from pathlib import Path
import hashlib,json,os,re,shutil,tempfile
root=Path('output/solver-accuracy-branch-sampling');out=root/'preflight-v1'
assert not out.exists();out.mkdir(parents=True)
parent=Path('output/solver-accuracy-deferred-allocation/progress-receipt-v1.json')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(parent)=='5e760b1c5064a9f239a94def072330bf1ee8b8f8ba60c391123f953f69c4f4de'
r=json.loads(parent.read_text(encoding='utf8'));assert len(r['sourceHashes'])==628
for n,h in r['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
nav=Path(tempfile.mkdtemp(prefix='riverlab-branch-nav-'))
# Historical input is supplied explicitly; never discover another user's caches.
shutil.copytree(Path(os.environ['RIVERLAB_HISTORICAL_GRAPH_DIR']),nav/'graphify-out')
data=json.loads((nav/'graphify-out/graph.json').read_text(encoding='utf8'));vocab=set()
for n in data['nodes']:
 for c in re.findall(r'[^\W\d_]+',n.get('label','')or'',re.UNICODE):
  for p in re.findall(r'[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+',c)or[c]:
   if 3<=len(p)<=30:vocab.add(p.lower())
(nav/'graphify-out/.vocab.txt').write_text('\n'.join(sorted(vocab)),encoding='utf8')
receipt={'previousGoalTurn':'progress','parentSha256':sha(parent),'parentSourceFilesUnchanged':628,'navigation':str(nav),'navigationNodes':len(data['nodes']),'navigationBoundary':'Old, partial, pre-path-qualified graph copied to a fresh mutable Ctemp directory. Direct source governs; no historical graph mutated.','relevantVocabulary':sorted(vocab&{'external','outcome','sampling','cfr','traversal','policy','node','game','state','checkpoint'})}
(out/'report.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps(receipt))

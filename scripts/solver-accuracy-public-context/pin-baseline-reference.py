from pathlib import Path
import datetime,hashlib,json,urllib.request
out=Path('output/solver-accuracy-public-context/reference-research-v1');assert not out.exists();out.mkdir(parents=True)
def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'RiverLab-public-algorithm-research','Accept':'application/vnd.github+json'if'api.github.com'in url else'*/*'})
 with urllib.request.urlopen(req,timeout=40)as r:return r.read()
api='https://api.github.com/repos/google-deepmind/open_spiel/commits?path=open_spiel/algorithms/outcome_sampling_mccfr.cc&per_page=1';raw=get(api);(out/'file-history.json').write_bytes(raw);commit=json.loads(raw)[0]['sha'];base='https://raw.githubusercontent.com/google-deepmind/open_spiel/'+commit;urls={'outcome_sampling_mccfr.cc':base+'/open_spiel/algorithms/outcome_sampling_mccfr.cc','LICENSE':base+'/LICENSE','vr-mccfr.pdf':'https://cdn.aaai.org/ojs/4048/4048-13-7107-1-10-20190704.pdf'};files={}
for name,url in urls.items():
 data=get(url);(out/name).write_bytes(data);files[name]={'url':url,'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)}
source=(out/'outcome_sampling_mccfr.cc').read_text(encoding='utf8');assert 'return baseline + (child_value - baseline) / sample_prob;'in source;assert 'return 0;'in source
(out/'manifest.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'repository':'https://github.com/google-deepmind/open_spiel','fileCommit':commit,'publicHistoryAPI':api,'publicHistorySha256':hashlib.sha256(raw).hexdigest(),'files':files,'purpose':'Pinned primary reference for the next independently proved variance-reduction experiment; no vendor code adopted or implementation/accuracy claim.','projectDependenciesChanged':False},indent=2)+'\n',encoding='utf8');print(json.dumps({'commit':commit,'files':files}))

"""End-to-end diagnostic clocks/export/replay on exposed mechanical fixtures."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-dense-job','stacks':[4,4,4],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':[],'ranges':[[{'cards':['Ac','Ad'],'weight':1}],[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
position={'street':'river','stacks':f['stacks'],'button':f['button'],'smallBlind':1,'bigBlind':2,'ante':0,'board':f['board'],'actions':[],'ranges':['AcAd','KcKd','QcQd'],'objective':'chip-ev','payouts':[],'bettingRules':f['bettingRules']}
jobs=[{'job':i,'case':0,'kind':kind,'seed':195701,'trainingMs':1000}for i,kind in enumerate(['sampler-trajectory','dense-trajectory','dense-cold'])]
m={'sourceHashes':{},'inputs':{},'denseLimits':{},'setupLimitMs':60000,'evaluationLimitMs':60000,'maximumEpisodes':16,'maximumPasses':16,'sampledMilestones':[1,4,8,16],'denseMilestones':[1,4,8,16],'timeMilestones':[100,500,1000]}
for name,data in [('manifest.json',m),('cases.json',[{'id':f['id'],'fixture':f,'position':position}]),('jobs.json',jobs)]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
records=[]
for i in range(3):
 p=subprocess.run(['node','--import','tsx','scripts/solver-accuracy-dense-worlds/job-v2.ts',str(protocol),str(i),str(out/f'job-{i}')],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
 (out/f'job-{i}-stdout.txt').write_bytes(p.stdout);(out/f'job-{i}-stderr.txt').write_bytes(p.stderr);assert p.returncode==0,p.stderr.decode(errors='replace')
 r=json.loads((out/f'job-{i}/report.json').read_text());assert r['status']=='update-limit' and r['points'][-1]['counter']==16 and r['points'][-1]['sourceFingerprintBefore']==r['points'][-1]['sourceFingerprintAfter'];records.append(r)
assert records[1]['points'][-1]['sourceFingerprintAfter']==records[2]['points'][-1]['sourceFingerprintAfter']
for i in [1,2]:assert records[i]['points'][-1]['outputs'][0]['evaluation']['gains']==records[1]['points'][-1]['outputs'][0]['evaluation']['gains']
paths=['scripts/solver-accuracy-dense-worlds/job-v2.ts','scripts/solver-accuracy-dense-worlds/current.ts','scripts/solver-accuracy-dense-worlds/check-job-v2.py'];report={'status':'passed','modes':[r['kind']for r in records],'counter16':True,'denseObservedVersusColdFingerprintEqual':True,'sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths},'boundary':'Exposed3player mechanical job clock/export controls only; no convergence-quality protocol run.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

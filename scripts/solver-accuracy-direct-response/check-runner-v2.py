"""End-to-end control on the already exposed elementary hidden-world trap."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-known-trap','stacks':[3,3],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':['call','check','check','check','check','check','r:1'],'ranges':[[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Ac','Ad'],'weight':1},{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
cases=[{'id':f['id'],'cohort':'mechanical-exposed-control','fixture':f}];jobs=[{'job':i,'case':0,'method':'population','initial':'uniform','budgetMs':budget,'timingKind':'mechanical','seed':1}for i,budget in enumerate([30000,0])]
manifest={'intent':'mechanical','sourceHashes':{},'inputs':{},'maximumRounds':3,'maximumPoliciesPerPlayer':3,'denominator':10,'oracleLimits':{'maximumNodes':200000},'metaLimits':{'maximumGridCandidates':300000,'maximumScalarTerms':100000000,'maximumTensorProfiles':27}}
for name,data in [('manifest.json',manifest),('cases.json',cases),('jobs.json',jobs)]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
records=[]
for i in range(2):
 command=['node','--import','tsx','scripts/solver-accuracy-direct-response/job-v2.ts',str(protocol),str(i),str(out/f'job-{i}')]
 p=subprocess.run(command,stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
 (out/f'job-{i}-stdout.txt').write_bytes(p.stdout);(out/f'job-{i}-stderr.txt').write_bytes(p.stderr);assert p.returncode==0,p.stderr.decode(errors='replace')
 r=json.loads((out/f'job-{i}/report.json').read_text());records.append(r)
assert records[0]['status']=='finite-numerical-gate-met' and records[0]['rounds'][0]['gains']==[1,0] and records[0]['gains']==[0,0]
assert records[1]['status']=='deadline' and records[1]['selectedProfile'] is False
p=subprocess.run(['node','--import','tsx','scripts/solver-accuracy-direct-response/replay-v2.ts',str(protocol),str(out/'job-0'),str(out/'replay')],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
(out/'replay-stdout.txt').write_bytes(p.stdout);(out/'replay-stderr.txt').write_bytes(p.stderr);assert p.returncode==0,p.stderr.decode(errors='replace')
paths=['scripts/solver-accuracy-direct-response/job-v2.ts','scripts/solver-accuracy-direct-response/replay-v2.ts','scripts/solver-accuracy-direct-response/check-runner-v2.py']
report={'status':'passed','candidateProtocolNotRun':True,'knownTrapRoundGains':[r['gains']for r in records[0]['rounds']],'zeroBudgetRetained':records[1]['status'],'frozenReplay':json.loads((out/'replay/report.json').read_text())['status'],'sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths},'boundary':'Exposed elementary mechanics only. No fresh quality fixture evaluated.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

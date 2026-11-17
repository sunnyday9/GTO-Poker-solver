"""Check actual-dispatch baseline capture/replay on an exposed mechanical game."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-actual-dispatch','stacks':[4,4,4],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':[],'ranges':[[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Ac','Ad'],'weight':1}],[{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
position={'street':'river','stacks':f['stacks'],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':f['board'],'actions':[],'ranges':['KcKd','AcAd','QcQd'],'objective':'chip-ev','payouts':[],'bettingRules':f['bettingRules']}
manifest={'intent':'mechanical','sourceHashes':{},'inputs':{},'oracleLimits':{'maximumNodes':200000}}
jobs=[{'job':0,'case':0,'method':'actual-v9','initial':'production-average','budgetMs':50,'timingKind':'mechanical-training-budget','seed':195701}]
for name,data in [('manifest.json',manifest),('cases.json',[{'id':f['id'],'cohort':'mechanical','fixture':f,'position':position}]),('jobs.json',jobs)]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
def execute(args,name):
 p=subprocess.run(['node','--import','tsx',*args],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
 (out/(name+'-stdout.txt')).write_bytes(p.stdout);(out/(name+'-stderr.txt')).write_bytes(p.stderr);assert p.returncode==0,p.stderr.decode(errors='replace')
execute(['scripts/solver-accuracy-direct-response/job-v2.ts',str(protocol),'0',str(out/'job')],'job')
r=json.loads((out/'job/report.json').read_text());assert r['status']=='evaluated' and r['selectedProfile'] and r['trainerBefore']==r['trainerAfter'];assert r['diagnostics']['engine']=='general-range-dcfr-v9' and r['diagnostics']['traversal']=='full-action-chance-sampling'
execute(['scripts/solver-accuracy-direct-response/replay-v2.ts',str(protocol),str(out/'job'),str(out/'replay')],'replay')
paths=['scripts/solver-accuracy-direct-response/job-v2.ts','scripts/solver-accuracy-direct-response/replay-v2.ts','scripts/solver-accuracy-direct-response/check-actual-v2.py'];report={'status':'passed','actualDispatch':r['diagnostics']['traversal'],'trainingUpdates':r['diagnostics']['updates'],'trainerFingerprintUnchanged':True,'frozenReplay':'passed','sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths},'boundary':'Exposed3player mechanical game only; no candidate/fresh quality outcome.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

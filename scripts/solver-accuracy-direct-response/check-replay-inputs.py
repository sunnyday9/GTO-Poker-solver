"""Unused-case tampering must still violate the complete frozen input hash."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();legacy=len(sys.argv)>2 and sys.argv[2]=='legacy';assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-known-trap','stacks':[3,3],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':['call','check','check','check','check','check','r:1'],'ranges':[[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Ac','Ad'],'weight':1},{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
cases=[{'id':f['id'],'cohort':'mechanical','fixture':f},{'id':'unused-control-case','fixture':f}];jobs=[{'job':0,'case':0,'method':'population','initial':'uniform','budgetMs':30000,'timingKind':'mechanical','seed':1}]
for name,data in [('cases.json',cases),('jobs.json',jobs)]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
manifest={'intent':'mechanical-fault','sourceHashes':{},'inputs':{name:hashlib.sha256((protocol/name).read_bytes()).hexdigest() for name in ['cases.json','jobs.json']},'maximumRounds':3,'maximumPoliciesPerPlayer':3,'denominator':10,'oracleLimits':{'maximumNodes':200000},'metaLimits':{'maximumGridCandidates':300000,'maximumScalarTerms':100000000,'maximumTensorProfiles':20000}}
(protocol/'manifest.json').write_text(json.dumps(manifest),encoding='utf8')
def run(args,name):
 p=subprocess.run(['node','--import','tsx',*args],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
 (out/(name+'-stdout.txt')).write_bytes(p.stdout);(out/(name+'-stderr.txt')).write_bytes(p.stderr);return p.returncode
assert run(['scripts/solver-accuracy-direct-response/job-v2.ts',str(protocol),'0',str(out/'job')],'job')==0
cases[1]['id']='tampered-unused-case';(protocol/'cases.json').write_text(json.dumps(cases),encoding='utf8')
script='scripts/solver-accuracy-direct-response/'+('replay.ts' if legacy else 'replay-v2.ts')
code=run([script,str(protocol),str(out/'job'),str(out/'replay')],'replay');assert code!=0,'Replay accepted a changed frozen input file'
paths=['scripts/solver-accuracy-direct-response/replay.ts','scripts/solver-accuracy-direct-response/replay-v2.ts','scripts/solver-accuracy-direct-response/check-replay-inputs.py'];report={'status':'passed','legacy':legacy,'changedFrozenInputRejected':True,'sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths}}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

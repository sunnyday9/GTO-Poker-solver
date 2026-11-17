"""Fault injection at the actual first component persistence operation."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();legacy=len(sys.argv)>2 and sys.argv[2]=='legacy';assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-known-trap','stacks':[3,3],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':['call','check','check','check','check','check','r:1'],'ranges':[[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Ac','Ad'],'weight':1},{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
manifest={'intent':'mechanical-fault','sourceHashes':{},'inputs':{},'maximumRounds':3,'maximumPoliciesPerPlayer':3,'denominator':10,'oracleLimits':{'maximumNodes':200000},'metaLimits':{'maximumGridCandidates':300000,'maximumScalarTerms':100000000,'maximumTensorProfiles':20000}}
for name,data in [('manifest.json',manifest),('cases.json',[{'id':f['id'],'cohort':'mechanical','fixture':f}]),('jobs.json',[{'job':0,'case':0,'method':'population','initial':'uniform','budgetMs':30000,'timingKind':'mechanical','seed':1}])]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
preload=out/'fault.cjs';preload.write_text("const fs=require('node:fs'),path=require('node:path'),old=fs.writeFileSync;fs.writeFileSync=function(file,...rest){if(/^component-.*\\.json$/.test(path.basename(String(file))))throw Error('Injected component persistence failure');return old.call(this,file,...rest);};require('node:module').syncBuiltinESMExports();",encoding='utf8')
script='scripts/solver-accuracy-direct-response/'+('job.ts' if legacy else 'job-v2.ts');p=subprocess.run(['node','--require',str(preload),'--import','tsx',script,str(protocol),'0',str(out/'job')],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
(out/'stdout.txt').write_bytes(p.stdout);(out/'stderr.txt').write_bytes(p.stderr);assert p.returncode==1
r=json.loads((out/'job/report.json').read_text());assert r['status']=='error' and 'Injected component' in r['error'] and r['selectedProfile'] is False
assert len(r['rounds'])==0,'Unpersisted round was committed into selected-result history'
paths=['scripts/solver-accuracy-direct-response/job.ts','scripts/solver-accuracy-direct-response/job-v2.ts','scripts/solver-accuracy-direct-response/check-commit.py'];report={'status':'passed','legacy':legacy,'failedPersistenceLeavesNoCommittedRound':True,'sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths}}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

"""Minimize actual sampler stop/failure accounting gaps without quality data."""
from pathlib import Path
import hashlib,json,subprocess,sys
out=Path(sys.argv[1]).resolve();legacy=sys.argv[2]=='legacy';mode=sys.argv[3];assert mode in ['resource','work'];assert not out.exists();out.mkdir(parents=True);protocol=out/'protocol';protocol.mkdir()
f={'id':'mechanical-dense-stop','stacks':[4,4,4],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':['2c','5d','8h','Js','9c'],'prefix':[],'ranges':[[{'cards':['Ac','Ad'],'weight':1}],[{'cards':['Kc','Kd'],'weight':1}],[{'cards':['Qc','Qd'],'weight':1}]],'objective':'chip-ev','payouts':[],'bettingRules':'contestable-increment-v2'}
position={'street':'river','stacks':f['stacks'],'button':0,'smallBlind':1,'bigBlind':2,'ante':0,'board':f['board'],'actions':[],'ranges':['AcAd','KcKd','QcQd'],'objective':'chip-ev','payouts':[],'bettingRules':f['bettingRules']}
m={'sourceHashes':{},'inputs':{},'denseLimits':{},'setupLimitMs':60000,'evaluationLimitMs':60000,'maximumEpisodes':1000000,'maximumPasses':1000000,'sampledMilestones':[1],'denseMilestones':[1],'timeMilestones':[100,500,1000]}
for name,data in [('manifest.json',m),('cases.json',[{'id':f['id'],'fixture':f,'position':position}]),('jobs.json',[{'job':0,'case':0,'kind':'sampler-trajectory','seed':195701,'trainingMs':1000}])]: (protocol/name).write_text(json.dumps(data),encoding='utf8')
uri=Path('src/solver/general-solver.ts').resolve().as_uri();hook=out/'hook.mjs'
body="import {GeneralSolver} from "+json.dumps(uri)+"; const old=GeneralSolver.prototype.step;let calls=0;GeneralSolver.prototype.step=function(){"
if mode=='resource':body+="if(++calls===2){Reflect.set(this,'attempts',Reflect.get(this,'attempts')+1);Reflect.set(this,'phase','resource-limit');return false;}return old.call(this);"
else:body+="const end=performance.now()+8;while(performance.now()<end){}throw Error('Injected failing work');"
hook.write_text(body+'};',encoding='utf8');script='scripts/solver-accuracy-dense-worlds/'+('job.ts'if legacy else'job-v2.ts')
p=subprocess.run(['node','--import','tsx','--import',hook.as_uri(),script,str(protocol),'0',str(out/'job')],stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,creationflags=subprocess.CREATE_NO_WINDOW)
(out/'stdout.txt').write_bytes(p.stdout);(out/'stderr.txt').write_bytes(p.stderr);assert p.returncode==(0 if mode=='resource'else 1),p.stderr.decode(errors='replace')
r=json.loads((out/'job/report.json').read_text())
if mode=='resource':
 assert r['status']=='resource-limit','Sampler resource stop was mislabeled'
 assert r['terminalCounter']==1 and r['finalStateCaptured']and r['points'][-1]['sourceFingerprintAfter']==r['terminalFingerprint']
 assert len(r['points'])==3,'Unchanged successful counter hid a changed terminal fingerprint'
else:assert r['status']=='error'and r['trainingMs']>0,'Failed step work was not charged'
paths=['scripts/solver-accuracy-dense-worlds/job.ts','scripts/solver-accuracy-dense-worlds/job-v2.ts','scripts/solver-accuracy-dense-worlds/check-stops-v2.py'];report={'status':'passed','legacy':legacy,'mode':mode,'resourceReasonAndTerminalFingerprintRetained':mode=='resource','failedWorkCharged':mode=='work','sourceHashes':{p:hashlib.sha256(Path(p).read_bytes()).hexdigest()for p in paths}}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report),flush=True)

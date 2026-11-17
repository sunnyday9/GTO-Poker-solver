"""Strict bindings shared by diagnostic reporting and replay scheduling."""
from pathlib import Path
import hashlib,json,subprocess
PROTOCOL_SHA='da5dbd2b01e921ab26942d192ffe192346a55c1dcfcabd3d9c1131609950df31'
def read(p):return json.loads(p.read_text(encoding='utf8'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def milestone_accounting(requested,labels,terminal_counter):
 counter=-1 if terminal_counter is None else terminal_counter
 return {'emittedFixedMilestones':[v for v in requested if 'fixed-'+str(v)in labels],'unemittedFixedMilestones':[v for v in requested if 'fixed-'+str(v)not in labels],'crossedButUnemittedFixedMilestones':[v for v in requested if counter>=v and 'fixed-'+str(v)not in labels],'unreachedFixedMilestones':[v for v in requested if counter<v]}
def verify_protocol(protocol):
 assert sha(protocol/'manifest.json')==PROTOCOL_SHA
 m=read(protocol/'manifest.json')
 for name,h in m['sourceHashes'].items():assert sha(Path(name))==h and sha(protocol/'source'/name)==h
 for name,h in m['inputs'].items():assert sha(protocol/name)==h
 return m
def replay_state(destination,protocol,original,job):
 """Keep completed failures; never silently restart an incomplete replay."""
 if not destination.exists():return {'status':'pending'}
 receipt=destination/'receipt.json'
 assert receipt.is_file(),'Existing replay is incomplete; inspect its actual process instead of restarting'
 rc=read(receipt)
 assert 'exitCode'in rc and rc.get('status','terminal')in['terminal','hard-timeout'],'Replay receipt is not terminal'
 if rc['exitCode']!=0 or rc.get('status')=='hard-timeout':return {'status':'error','exitCode':rc['exitCode'],'receiptSha256':sha(receipt)}
 report=destination/'artifacts/report.json'
 if not report.is_file():return {'status':'error','reason':'Successful process has no replay report','receiptSha256':sha(receipt)}
 rr=read(report)
 assert rr['job']==job
 if rr['status']not in['passed','not-measured']:return {'status':'error','reason':'Replay result is not successful','reportSha256':sha(report)}
 command=rc['command'];index=next(i for i,v in enumerate(command)if v.replace('\\','/').endswith('scripts/solver-accuracy-dense-worlds/replay.ts'))
 assert Path(command[index+1]).resolve()==protocol.resolve()and Path(command[index+2]).resolve()==original.resolve()
 r=read(original/'report.json');assert r['job']==job and r['protocolSha256']==PROTOCOL_SHA
 checked=subprocess.run(['node','--import','tsx','scripts/solver-accuracy-dense-worlds/replay-bindings.ts',str(protocol),str(original),str(destination)],capture_output=True,text=True,timeout=60,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
 assert checked.returncode==0,checked.stderr
 return {'status':rr['status'],'bindings':json.loads(checked.stdout),'receiptSha256':sha(receipt),'reportSha256':sha(report)}

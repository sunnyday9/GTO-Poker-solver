"""Exercise terminal replay errors, incomplete guards, and real table bindings."""
from pathlib import Path
import json,shutil,sys
from postprocess import read,replay_state,verify_protocol,milestone_accounting
root=Path('output/solver-accuracy-dense-worlds');protocol=root/'protocol-v1';out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
verify_protocol(protocol);passed=[]
missed=milestone_accounting([1024,8192],['initial'],1024);assert missed['unreachedFixedMilestones']==[8192]and missed['unemittedFixedMilestones']==[1024,8192]and missed['crossedButUnemittedFixedMilestones']==[1024]
observed=milestone_accounting([1024,8192],['initial','fixed-1024'],1024);assert observed['emittedFixedMilestones']==[1024]and observed['unemittedFixedMilestones']==[8192]and not observed['crossedButUnemittedFixedMilestones']
assert milestone_accounting([1024],[],None)['unreachedFixedMilestones']==[1024];passed.append('crossed, emitted, unreached and unknown-counter milestones stay distinct')
original=root/'group-0-v1/artifacts/job-003/artifacts'
assert replay_state(out/'absent',protocol,original,3)['status']=='pending';passed.append('absent remains pending')
for name,receipt,partial in [('failed',{'exitCode':1,'status':'terminal'},True),('timeout',{'exitCode':-9,'status':'hard-timeout'},False),('zero-no-report',{'exitCode':0,'status':'terminal'},False)]:
 d=out/name;d.mkdir();(d/'receipt.json').write_text(json.dumps(receipt),encoding='utf8')
 if partial:(d/'artifacts').mkdir();(d/'artifacts/report.json').write_text(json.dumps({'job':3,'status':'passed'}),encoding='utf8')
 assert replay_state(d,protocol,original,3)['status']=='error';passed.append(name+' retained as error')
d=out/'incomplete';d.mkdir()
try:replay_state(d,protocol,original,3)
except AssertionError:passed.append('incomplete existing replay blocks restart')
else:raise AssertionError('Incomplete guard failed')
# Require every timing benchmark terminal before invoking even lookup-only Node work.
assert all((root/f'group-{g}-v1/receipt.json').is_file()for g in range(7))
assert replay_state(root/'replay-job-003-v1',protocol,original,3)['status']=='passed';passed.append('existing real replay003 bindings validated')
source_replay=root/'replay-job-003-v1';rr=read(source_replay/'artifacts/report.json');source=read(original/'report.json')
for name in ['wrong-point','wrong-table']:
 d=out/name;(d/'artifacts').mkdir(parents=True);copied=out/(name+'-original');copied.mkdir();(copied/'report.json').write_text(json.dumps(source),encoding='utf8')
 for v in source['points'][-1]['outputs']:shutil.copyfile(original/v['file'],copied/v['file'])
 changed=json.loads(json.dumps(rr))
 if name=='wrong-point':changed['point']+=1
 else:
  table_path=copied/source['points'][-1]['outputs'][0]['file'];table=read(table_path);freq=table['rows'][0][0]['frequencies'];freq[0]+=0.1;freq[1]-=0.1;table_path.write_text(json.dumps(table),encoding='utf8')
 (d/'artifacts/report.json').write_text(json.dumps(changed),encoding='utf8');(d/'receipt.json').write_text(json.dumps({'status':'terminal','exitCode':0,'command':['node','--import','tsx','scripts/solver-accuracy-dense-worlds/replay.ts',str(protocol),str(copied),str(d/'artifacts')]}),encoding='utf8')
 try:replay_state(d,protocol,copied,3)
 except AssertionError:passed.append(name+' reuse rejected')
 else:raise AssertionError(name+' reuse incorrectly passed')
(out/'report.json').write_text(json.dumps({'status':'passed','checks':passed,'trainingUpdates':0,'qualityCasesAdded':0},indent=2)+'\n',encoding='utf8');print(json.dumps({'status':'passed','checks':len(passed)}),flush=True)

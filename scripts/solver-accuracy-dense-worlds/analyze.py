"""Account for every frozen diagnostic job and every committed observation."""
from pathlib import Path
from collections import Counter,defaultdict
import hashlib,json,math,sys
from postprocess import replay_state,verify_protocol,milestone_accounting
root=Path('output/solver-accuracy-dense-worlds');protocol=root/'protocol-v1';out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();m=read(protocol/'manifest.json');jobs=read(protocol/'jobs.json');cases=read(protocol/'cases.json');protocol_sha=sha(protocol/'manifest.json');groups={};rows=[]
assert protocol_sha=='da5dbd2b01e921ab26942d192ffe192346a55c1dcfcabd3d9c1131609950df31' and len(jobs)==56 and len(cases)==14
verify_protocol(protocol)
for g in range(7):
 base=root/f'group-{g}-v1';p=base/'artifacts/report.json'
 if not p.is_file()or not(base/'receipt.json').is_file():continue
 r=read(p);assert r['group']==g and r['planned']==r['terminal']==8 and r['protocolSha256']==protocol_sha and {v['job']for v in r['records']}==set(range(g*8,g*8+8))
 assert read(base/'receipt.json')['exitCode']==(0 if all(v['exitCode']==0 for v in r['records'])else 1);groups[g]=r
for job in jobs:
 i=job['job'];c=cases[job['case']];f=c['fixture'];n=len(f['stacks']);row={**job,'id':c['id'],'players':n,'objective':f['objective'],'cohort':c['cohort']}
 requested=(m['sampledMilestones']if job['kind']=='sampler-trajectory'else m['denseMilestones'])if job['kind']!='dense-cold'else[]
 row.update(emittedFixedMilestones=[],unemittedFixedMilestones=list(requested),crossedButUnemittedFixedMilestones=[],unreachedFixedMilestones=None,unemittedTimeLabels=list(m['timeMilestones'])if job['kind']!='dense-cold'else[])
 if i//8 not in groups:row.update(status='pending-group',points=0,finalAverageNumerical=False,finalCurrentNumerical=False,replay='pending');rows.append(row);continue
 base=root/f'group-{i//8}-v1/artifacts'/f'job-{i:03}';receipt=read(base/'receipt.json');p=base/'artifacts/report.json'
 if not p.is_file():row.update(status='process-failure',receipt=receipt,points=0,finalAverageNumerical=False,finalCurrentNumerical=False,replay='not-measured');rows.append(row);continue
 r=read(p);assert r['job']==i and r['case']==job['case']and r['kind']==job['kind']and r['protocolSha256']==protocol_sha and r['trainingBudgetMs']==job['trainingMs']
 span=sum(f['stacks'])if f['objective']=='chip-ev'else f['payouts'][0];depth=sum(f['stacks'])+5*n;allowance=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);curve=[];last_counter=-1;last_training=-1;labels=set()
 for point in r['points']:
  assert point['point']==len(curve)and point['counter']>=last_counter and point['trainingMs']>=last_training and point['sourceFingerprintBefore']==point['sourceFingerprintAfter']and point['referenceFingerprintUnchanged']is True
  assert point['worldTraversals']==point['counter']*(1 if job['kind']=='sampler-trajectory'else r['dimensions']['worlds'])
  last_counter=point['counter'];last_training=point['trainingMs'];labels.update(point['labels']);assert [v['output']for v in point['outputs']]==['average','current'];outputs=[]
  for v in point['outputs']:
   ev=v['evaluation'];assert ev['nodes']==r['dimensions']['nodes']and ev['worlds']==r['dimensions']['worlds']and len(ev['values'])==len(ev['bestResponse'])==len(ev['gains'])==n
   assert abs(sum(ev['values']))<1e-8
   for value,best,gain in zip(ev['values'],ev['bestResponse'],ev['gains']):assert all(math.isfinite(x)for x in [value,best,gain])and math.isclose(best-value,gain,abs_tol=1e-8,rel_tol=0)
   scale=ev['rootPot']if f['objective']=='chip-ev'else sum(f['payouts']);gate=.01*scale;assert math.isclose(v['gate'],gate,abs_tol=1e-12,rel_tol=0)and math.isclose(v['allowance'],allowance,abs_tol=1e-12,rel_tol=0)
   numerical=all(g+allowance<=gate for g in ev['gains']);assert numerical==v['numericalGate'];table=read(base/'artifacts'/v['file']);assert table['digests']==v['digests']and len(table['rows'])==n
   outputs.append({'output':v['output'],'gains':ev['gains'],'maximumGain':max(ev['gains']),'gate':gate,'numerical':numerical,'digests':v['digests']})
  curve.append({'point':point['point'],'labels':point['labels'],'counter':point['counter'],'trainingMs':point['trainingMs'],'lastCommitMs':point['lastCommitMs'],'outputs':outputs})
 if r['finalStateCaptured']:
  assert r['points']and r['points'][-1]['counter']==r['terminalCounter']and r['points'][-1]['sourceFingerprintAfter']==r['terminalFingerprint']
 completed=receipt['status']=='terminal'and receipt['exitCode']==0;final=curve[-1]if curve else None
 replay_result=replay_state(root/f'replay-job-{i:03}-v1',protocol,base/'artifacts',i);replay=replay_result['status']
 terminal_counter=r.get('terminalCounter');terminal_counter=-1 if terminal_counter is None else terminal_counter
 cold=None
 if job['kind']=='dense-cold':
  last=r['lastCommitMs'];elapsed=r.get('elapsedBeforeCertificationMs')
  assert math.isfinite(last)and last>=0
  if elapsed is not None:assert math.isfinite(elapsed)and elapsed>=last and elapsed>=r['setupMs']
  cold={'budgetMs':job['trainingMs'],'lastCommitMs':last,'lastCommitOverrunMs':max(0,last-job['trainingMs']),'lastCommitWithinBudget':last<=job['trainingMs'],'elapsedBeforeCertificationMs':elapsed,'elapsedBeforeCertificationOverrunMs':None if elapsed is None else max(0,elapsed-job['trainingMs']),'strictDeadlineGuaranteed':False}
 row.update(milestone_accounting(requested,labels,r.get('terminalCounter')));row.update(replayDetails=replay_result,coldTiming=cold)
 row.update(status=r['status'],stage=r['stage'],error=r.get('error'),processExitCode=receipt['exitCode'],points=len(curve),terminalCounter=r.get('terminalCounter'),terminalCaptured=r['finalStateCaptured'],trainingMs=r['trainingMs'],setupMs=r['setupMs'],observationMs=r['observationMs'],processElapsedSeconds=receipt['processElapsedSeconds'],lastCommitMs=r['lastCommitMs'],elapsedBeforeCertificationMs=r.get('elapsedBeforeCertificationMs'),dimensions=r.get('dimensions'),traversal=(r['points'][-1].get('diagnostics')or{}).get('traversal')if r['points']else None,unreachedFixedMilestones=[v for v in requested if terminal_counter<v],unemittedTimeLabels=[v for v in m['timeMilestones']if job['kind']!='dense-cold'and'training-ms-'+str(v)not in labels],finalAverageNumerical=bool(final and final['outputs'][0]['numerical']and completed and r['finalStateCaptured']),finalCurrentNumerical=bool(final and final['outputs'][1]['numerical']and completed and r['finalStateCaptured']),curve=curve,replay=replay,broadGrade=None)
 rows.append(row)
families=defaultdict(list)
for r in rows:families[(r['kind'],r['players'],r['objective'])].append(r)
summary=[{'kind':k[0],'players':k[1],'objective':k[2],'planned':len(rs),'statuses':dict(Counter(r['status']for r in rs)),'finalAverageNumerical':sum(r['finalAverageNumerical']for r in rs),'finalCurrentNumerical':sum(r['finalCurrentNumerical']for r in rs)}for k,rs in families.items()]
result={'schema':'dense-world-analysis-v1','protocolSha256':protocol_sha,'plannedJobs':56,'terminalGroups':len(groups),'terminalJobs':8*len(groups),'pendingGroups':[g for g in range(7)if g not in groups],'families':summary,'replayCounts':dict(Counter(r['replay']for r in rows)),'rows':rows,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'goalComplete':False,'broadGrade':None,'boundary':'Exposed finite-river trajectories. Complete final flags require process success/terminal capture; independent replay status remains separate. Missing fixed milestones/time labels retained; do not pretend observations happened before their actual counters/times. No fresh acceptance, statistical method guarantee, multiplayer convergence, end-to-end5s or broad/practice qualification.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'terminalJobs':result['terminalJobs'],'planned':56,'pendingGroups':result['pendingGroups'],'families':summary,'replayCounts':result['replayCounts']}),flush=True)

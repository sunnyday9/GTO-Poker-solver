"""Account for every frozen job; no numerical subset becomes a broad grade."""
from pathlib import Path
from collections import Counter,defaultdict
import hashlib,json,sys,math
root=Path('output/solver-accuracy-direct-response');protocol=root/'quality-protocol-v1';target=Path(sys.argv[1]);assert not target.exists();target.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();m=read(protocol/'manifest.json');jobs=read(protocol/'jobs.json');cases=read(protocol/'cases.json');rows=[];groups={};replays={}
for p,h in m['sourceHashes'].items():assert sha(Path(p))==h and sha(protocol/'source'/p)==h
for p,h in m['inputs'].items():assert sha(protocol/p)==h
for g in range(6):
 p=root/f'group-{g}-v1/artifacts/report.json'
 if p.is_file():groups[g]=read(p);assert groups[g]['planned']==groups[g]['terminal']==10 and groups[g]['protocolSha256']==sha(protocol/'manifest.json')
 p=root/f'replay-group-{g}-v1/artifacts/report.json'
 if p.is_file():
  rr=read(p);assert len(rr['records'])==10
  for r in rr['records']:replays[r['job']]=r
for job in jobs:
 index=job['job'];c=cases[job['case']];base=root/f'group-{index//10}-v1/artifacts'/f'job-{index:03}';path=base/'artifacts/report.json';row={**job,'id':c['id'],'cohort':c['cohort'],'players':len(c['fixture']['stacks'])}
 if not path.is_file():
  receipt=read(base/'receipt.json')if(base/'receipt.json').is_file()else None
  row.update(status='unstarted-or-process-failure',processReceipt=receipt,selectedProfile=False,numericalGate=False,budgetQualified=False);rows.append(row);continue
 r=read(path);assert r['protocolSha256']==sha(protocol/'manifest.json') and r['job']==index and r['id']==c['id'] and r['protocolIntent']=='quality'
 receipt=read(base/'receipt.json');assert receipt['jobReportPresent']
 span=sum(c['fixture']['stacks'])if c['fixture']['objective']=='chip-ev'else c['fixture']['payouts'][0];depth=sum(c['fixture']['stacks'])+5*len(c['fixture']['stacks']);allowance=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);assert math.isclose(allowance,r['numericalSensitivityAllowance'],abs_tol=1e-12)
 gains=r['gains'];numerical=bool(gains is not None and all(math.isfinite(v) and v+allowance<=r['gate']for v in gains));assert numerical==r['finiteNumericalGateMet']
 for round in r['rounds']:
  assert round['fingerprintsBefore']==round['fingerprintsAfter'];assert len(round['gains'])==len(c['fixture']['stacks'])
  for p,(v,b,g)in enumerate(zip(round['values'],round['bestResponse'],round['gains'])):
   assert math.isclose(b-v,g,abs_tol=1e-8)
   d=round['decomposition'][p];assert math.isclose(d['fullGain'],g,abs_tol=1e-8)and math.isclose(d['restrictedGap']+d['outsideGap'],g,abs_tol=1e-8)
 if r.get('trainerBefore')is not None:
  if r['selectedProfile'] or r.get('trainerAfter')is not None:assert r.get('trainerAfter')==r['trainerBefore']
 replay=replays.get(index,{});failure=bool(r['selectedProfile'] and gains is not None and any(v-allowance>r['gate']for v in gains))
 row.update(status=r['status'],stage=r['stage'],error=r.get('error'),selectedProfile=r['selectedProfile'],rounds=len(r['rounds']),gains=gains,gate=r['gate'],sensitivity=allowance,numericalGate=numerical,budgetQualified=r['budgetQualifiedCandidate'],failureDemonstrated=failure,algorithmMs=r['algorithmMs'],processElapsedSeconds=receipt['processElapsedSeconds'],traversal=(r.get('diagnostics')or{}).get('traversal'),replay=replay.get('status','pending'),broadGrade=None)
 rows.append(row)
families=defaultdict(list)
for r in rows:families[(r['cohort'],r['method'],r['timingKind'],r['budgetMs'])].append(r)
summary=[]
for key,rs in families.items():summary.append({'cohort':key[0],'method':key[1],'timingKind':key[2],'budgetMs':key[3],'planned':len(rs),'statuses':dict(Counter(r['status']for r in rs)),'selectedProfiles':sum(r['selectedProfile']for r in rs),'finiteNumericalGates':sum(r['numericalGate']for r in rs),'budgetQualifiedCandidates':sum(r['budgetQualified']for r in rs),'selectedFailures':sum(r.get('failureDemonstrated',False)for r in rs)})
report={'schema':'direct-response-analysis-v1','protocolSha256':sha(protocol/'manifest.json'),'plannedJobs':60,'terminalGroups':len(groups),'terminalJobs':sum(g['terminal']for g in groups.values()),'pendingGroups':[g for g in range(6)if g not in groups],'replayPlanned':60,'replayStatusCounts':dict(Counter(r.get('replay','not-measured')for r in rows)),'families':summary,'rows':rows,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'broadGrade':None,'goalComplete':False,'boundary':'All60frozen jobs retained. Selected failures and finite numerical gates refer only to complete declared river/range/wager games in floating arithmetic. They are not formal intervals, all-wager/broad, end-to-end five-second or per-action re-solving qualification. Warm and baseline timing contracts remain distinct.'}
(target/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'terminalJobs':report['terminalJobs'],'planned':60,'pendingGroups':report['pendingGroups'],'families':summary,'replayStatusCounts':report['replayStatusCounts']}),flush=True)

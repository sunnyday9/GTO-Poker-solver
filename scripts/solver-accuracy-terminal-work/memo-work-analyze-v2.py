from pathlib import Path
from collections import Counter,defaultdict
import hashlib,json,math,statistics,sys
root=Path('output/solver-accuracy-terminal-work');protocol=root/'memo-work-protocol-v2';out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True);read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();m=read(protocol/'manifest.json');jobs=read(protocol/'jobs.json');cases=read(protocol/'cases.json');protocol_sha=sha(protocol/'manifest.json');groups={};rows=[]
for name,h in m['sourceHashes'].items():assert sha(Path(name))==h and sha(protocol/'source'/name)==h
for name,h in m['inputs'].items():assert sha(protocol/name)==h
assert len(jobs)==56 and len(cases)==14
for g in range(7):
 base=root/f'memo-work-group-{g}-v2';p=base/'artifacts/report.json'
 if not p.is_file()or not(base/'receipt.json').is_file():continue
 r=read(p);assert r['group']==g and r['planned']==r['terminal']==8 and r['protocolSha256']==protocol_sha and{v['job']for v in r['records']}==set(range(8*g,8*g+8));assert read(base/'receipt.json')['exitCode']==(0 if all(v['exitCode']==0 for v in r['records'])else 1);groups[g]=r
for job in jobs:
 i=job['job'];c=cases[job['case']];row={**job,'id':c['id'],'players':len(c['position']['stacks']),'objective':c['position']['objective'],'qualityGrade':None}
 if i//8 not in groups:row.update(status='pending',measured=False);rows.append(row);continue
 base=root/f'memo-work-group-{i//8}-v2/artifacts/job-{i:03}';rc=read(base/'receipt.json');p=base/'artifacts/report.json'
 if not p.is_file():row.update(status='no-report',measured=False,receipt=rc);rows.append(row);continue
 r=read(p);assert r['job']==i and r['case']==job['case']and r['seed']==job['seed']and r['order']==job['order']and r['protocolSha256']==protocol_sha;rs=r['records'];assert[v['mode']for v in rs]==job['order'];b=next(v for v in rs if v['mode']=='baseline');measured=rc['status']=='terminal'and rc['exitCode']==0 and r['status']=='passed';records=[]
 for v in rs:
  if measured:
   assert v['status']=='target-complete'and v['episodes']==m['successfulEpisodes']and v['fingerprint']==b['fingerprint']and v['root']==b['root']and v['calls']==b['calls']and v['continuationSeen']==b['continuationSeen']and v['continuationUnknown']==b['continuationUnknown']and v['traversal']==b['traversal']
   assert all(math.isfinite(v[k])and v[k]>=0 for k in ['setupMs','trainingMs','elapsedBeforeCaptureMs','lastCommitMs']);assert v['lastCommitMs']<=v['elapsedBeforeCaptureMs']
   if v['mode']!='baseline':
    s=v['statistics'];cap=m['modes'][v['mode']];assert s['terminalAdmissions']<=cap['terminalEntries']and s['icmAdmissions']<=cap['icmEntries']and s['valueCells']<=cap['valueCells']and s['terminalKeyBytes']+s['helperKeyBytes']<=cap['terminalKeyBytes']and s['publicKeyAdmissions']<=cap['terminalEntries']
  records.append({k:v.get(k)for k in ['mode','status','error','calls','episodes','setupMs','trainingMs','elapsedBeforeCaptureMs','lastCommitMs','fingerprint','traversal','phase','statistics']})
 row.update(status=r['status'],measured=measured,processExitCode=rc['exitCode'],reportSha256=sha(p),records=records)
 if measured:row['pairedTotalRatios']={v['mode']:v['elapsedBeforeCaptureMs']/b['elapsedBeforeCaptureMs']for v in rs if v['mode']!='baseline'}
 rows.append(row)
bycase=[]
for ci,c in enumerate(cases):
 rs=[r for r in rows if r['case']==ci];modes={}
 for mode in ['terminal-only','icm-only','combined']:
  values=[r['pairedTotalRatios'][mode]for r in rs if r['measured']];modes[mode]={'measuredJobs':len(values),'medianPairedTotalRatio':statistics.median(values)if values else None,'ratios':values}
 bycase.append({'case':ci,'id':c['id'],'players':len(c['position']['stacks']),'objective':c['position']['objective'],'modes':modes})
result={'protocolSha256':protocol_sha,'plannedJobs':56,'terminalJobs':8*len(groups),'pendingGroups':[g for g in range(7)if g not in groups],'measuredJobs':sum(r['measured']for r in rows),'statuses':dict(Counter(r['status']for r in rows)),'cases':bycase,'rows':rows,'qualityCasesAdded':0,'productionChanged':False,'ordinaryPracticeCellsUngraded':64,'goalComplete':False,'boundary':m['boundary']+' Ratios below1mean less measured local fixed-work time; descriptive within-process treatment comparisons, not independent confidence intervals or five-second quality.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'terminalJobs':result['terminalJobs'],'measuredJobs':result['measuredJobs'],'pendingGroups':result['pendingGroups'],'statuses':result['statuses']}),flush=True)

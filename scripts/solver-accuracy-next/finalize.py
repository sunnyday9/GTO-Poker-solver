"""Append-only delivery accounting; never modify old results or receipts."""
from pathlib import Path
import csv,datetime,difflib,hashlib,json
root=Path.cwd();out=root/'output/solver-accuracy-next';target=out/'final-delivery-receipt.json'
if target.exists():raise RuntimeError('Never overwrite final receipt')
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
audit=read(out/'audit-v2.json')
if audit['status']!='passed':raise RuntimeError('Audit incomplete')
old=read(root/'output/texas-repair/final-delivery-receipt.json')
drift=[p for p,v in old['artifacts'].items() if not (root/p).exists() or sha(root/p)!=v['sha256']]
if drift!=['tests/training-support.test.ts']:raise RuntimeError('Unexpected prior artifact drift '+str(drift))
original_test=root/'output/texas-repair/final-audit/supplemental/tests/training-support.test.ts'
if sha(original_test)!=old['artifacts']['tests/training-support.test.ts']['sha256']:raise RuntimeError('Original test not preserved')
patch=[]
for name in ['src/solver/general-solver.ts','src/solver/range-profile.ts','src/practice/training-support.ts','vitest.config.ts','tests/training-support.test.ts']:
 prior=out/'pilot-v1/source'/name
 if name=='tests/training-support.test.ts':prior=original_test
 a=prior.read_text(encoding='utf8').splitlines(keepends=True) if prior.exists() else []
 b=(root/name).read_text(encoding='utf8').splitlines(keepends=True)
 patch.extend(difflib.unified_diff(a,b,fromfile='a/'+name if a else '/dev/null',tofile='b/'+name))
(out/'implementation.patch').write_text(''.join(patch),encoding='utf8')
rows=[];studies={}
for name,directory in [('pilot','pilot-results-v1'),('extension','extension-results-v1'),('optimized','optimized-results-v1'),('acceptance-candidate','acceptance-results-v1'),('acceptance-prior','acceptance-baseline-results-v1')]:
 report=read(out/directory/'report.json');studies[name]={'slots':len(report['results']),'passes':sum(x['grade'] is True for x in report['results']),'failures':sum(x['grade'] is False for x in report['results']),'executionFailures':sum(x['status']=='execution-failure' for x in report['results'])}
 for r in report['results']:
  e=r.get('evaluation',{});d=r.get('diagnostics',{});rows.append({'study':name,'identity':r['identity'],'status':r['status'],'grade':r['grade'],'gainUnit':'chips','gainScale':'starting chip pot','gains':json.dumps(e.get('gains')),'maxGainFractionScale':max(e['normalizedGains']) if e else None,'updates':d.get('updates'),'phase':d.get('phase'),'elapsedMs':r.get('wallMs')})
broader=read(out/'broader-results-v2/report.json');studies['broader']={'slots':46,'evaluated':16,'passes':13,'failures':3,'executionOnly':30,'executionFailures':sum(r['status']=='execution-failure' for r in broader['results'])}
for r in broader['results']:
 e=r.get('evaluation',{});d=r.get('diagnostics',{});rows.append({'study':'broader','identity':r['id'],'status':r['status'],'grade':r['grade'],'gainUnit':e.get('unit'),'gainScale':r.get('gateScale'),'gains':json.dumps(e.get('gains')),'maxGainFractionScale':max(e['gains'])/r['gateScale'] if e else None,'updates':d.get('updates'),'phase':d.get('phase'),'elapsedMs':r.get('elapsedMs')})
preflop=read(out/'practice-preflop-v1/artifacts/report.json');studies['compiled-preflop-response']={'slots':54,'passes':sum(r['grade'] is True for r in preflop['results']),'failures':sum(r['grade'] is False for r in preflop['results']),'independentEquityExperiments':2}
for r in preflop['results']:
 d=r['reply']['record'];rows.append({'study':'compiled-preflop-response','identity':r['id'],'status':r['status'],'grade':r['grade'],'gainUnit':r['unit'],'gainScale':r['gateScale'],'gains':json.dumps([r['gain']]),'maxGainFractionScale':r['gain']/r['gateScale'],'updates':d['episodes'],'phase':d['solver']['phase'],'elapsedMs':r['elapsedMs']})
for group in ['practice-hands-v1','practice-streets-v1']:
 for r in read(out/group/'artifacts/report.json')['results']:rows.append({'study':group,'identity':str(r['case']['seed']),'status':r['status'],'grade':None,'gainUnit':None,'gainScale':None,'gains':'null','maxGainFractionScale':None,'updates':None,'phase':'complete-hand','elapsedMs':r['elapsedMs']})
with (out/'case-results-v1.csv').open('x',newline='',encoding='utf8') as f:
 writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
# Archive only code and authored evidence; fresh browser runtime profile/cache
# files are operational state, not strategy inputs or acceptance artifacts.
files={}
for p in out.rglob('*'):
 if p.is_file() and not any(x.startswith('isolated-profile') or x.startswith('profile-') for x in p.relative_to(out).parts):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
extra=[root/'docs/research/solver-accuracy-next/outcome.md',root/'docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v3.json']+list((root/'.scratch/solver-accuracy-next').rglob('*.md'))+list((root/'.scratch/solver-accuracy-next').glob('*.json'))
for p in extra:files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
sources={}
paths=[root/p for p in old['frozenSourceHashes']]+[root/'vitest.config.ts']+list((root/'scripts/solver-accuracy-next').glob('*'))+list((root/'tests').glob('*.test.ts'))+list((root/'tests').glob('*.test.tsx'))
for p in paths:
 if p.is_file():sources[p.relative_to(root).as_posix()]=sha(p)
receipt={'schema':'riverlab.solver-accuracy-next-delivery.v1','completedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'userFacingDate':'2026-11-14','userTimezone':'Asia/Shanghai','stageStatus':'complete','strategyAccuracyStatus':'partial','engine':'general-range-dcfr-v3','practiceRevision':'shared-general-profile-v3','candidate':'experimental-range-dcfr-v3-optimized1','defaultPracticeMilliseconds':5000,'pairedInformationSetCap':250000,'offlineMaximumMilliseconds':600000,'studies':studies,'engineering':audit['engineering'],'wholeHandExecutions':len(audit['wholeHands']),'wholeHandWorkerDecisions':sum(h['workerDecisions'] for h in audit['wholeHands']),'uniformSelectedPracticeRows':sum(h['uniformSelectedRows'] for h in audit['wholeHands']),'savedPolicyRowsAudited':audit['totalSavedPolicyRows'],'maxFrequencySumError':audit['maxFrequencySumError'],'retainedMultiplayerFailures':audit['broaderNumericalFailures'],'ordinaryPracticeGradingEnabled':False,'ownerDataUsed':False,'visibleWindowsUsed':False,'priorDeliveryReceiptSha256':sha(root/'output/texas-repair/final-delivery-receipt.json'),'priorArtifactAccounting':{'unchanged':241,'total':242,'intentionalMaintainedTestUpdate':drift,'originalTestArchive':original_test.relative_to(root).as_posix(),'originalTestSha256':sha(original_test)},'frozenSourceHashes':sources,'artifacts':files,'caseCsvRows':len(rows),'boundary':'Restricted finite heads-up and conditional preflop improvements; three multiplayer failures and two untrained selected practice rows remain. No broad preflop, multiplayer or repeatedly resolved full-hand equilibrium certificate.'}
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8')
print(json.dumps({'receipt':str(target),'sha256':sha(target),'artifacts':len(files),'sourceFiles':len(sources),'caseRows':len(rows),'strategyAccuracyStatus':receipt['strategyAccuracyStatus']}))

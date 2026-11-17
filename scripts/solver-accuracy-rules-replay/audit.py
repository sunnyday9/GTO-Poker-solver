from pathlib import Path
import hashlib,json,math,re,zipfile
root=Path('output/solver-accuracy-rules-replay');target=root/'audit-v1.json';assert not target.exists()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior_path=Path('output/solver-accuracy-broad/progress-receipt-v1.json');assert sha(prior_path)=='d9a22a8ab8d08079b11ed685554df93693fc5e27db0ca8a68e1fac1f91aeb91d'
historical={};prior_receipts=[]
for path in [Path('output/solver-accuracy-next/final-delivery-receipt.json'),Path('output/solver-accuracy-texas/final-delivery-receipt.json'),prior_path]:
 receipt=read(path)
 for filename,entry in receipt['artifacts'].items():
  assert sha(Path(filename))==entry['sha256'],filename
  if filename in historical:assert historical[filename]==entry['sha256']
  historical[filename]=entry['sha256']
 prior_receipts.append({'path':str(path),'sha256':sha(path),'artifacts':len(receipt['artifacts'])})
baseline=root/'baseline-v5-v1';bm=read(baseline/'manifest.json')
for p,h in bm['sourceHashes'].items():assert sha(baseline/'source'/p)==h,p
scope_path=Path('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json');scope=read(scope_path)
assert scope['policyRevision']=='shared-general-profile-v6' and not scope['scope']['strategyGrading']
for p,h in scope['policySources'].items():assert sha(Path(p))==h,p
assert hashlib.sha256(json.dumps(scope['policySources'],separators=(',',':')).encode()).hexdigest()==scope['policySourceDigest']
support=Path('src/practice/training-support.ts').read_text(encoding='utf8');assert sha(scope_path) in support and scope['policySourceDigest'] in support and 'strategyGradingEnabled:false' in support
production_changes=[]
first=root/'acceptance-v6-v1';fm=read(first/'manifest.json');exceptions={'src/practice/session.ts','src/practice/training-support.ts','src/solver/session-solver.ts','src/analysis/snapshot-validation.ts'}
for p,h in fm['sourceHashes'].items():
 assert sha(first/'source'/p)==h,p
 if p.startswith('src/') and sha(Path(p))!=h:assert p in exceptions,p;production_changes.append(p)
old=(first/'source/src/solver/session-solver.ts').read_text(encoding='utf8');new=Path('src/solver/session-solver.ts').read_text(encoding='utf8');extract=lambda s:s.split('export function initialPriors',1)[1].split('/**',1)[0];assert extract(old)==extract(new)
later=root/'exposed-regression-v6-v1';lm=read(later/'manifest.json')
for p,h in lm['sourceHashes'].items():
 assert sha(later/'source'/p)==h,p
 if p.startswith('src/'):assert sha(Path(p))==h,p
all_rows=[];policy_rows=0;max_probability_error=0
for name,protocol,expected,engines in [('acceptance-v6-results-v1',first,56,['baseline','candidate']),('exposed-regression-v6-results-v1',later,24,['candidate'])]:
 m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');assert sha(protocol/'cases.json')==m['casesSha256'];report=read(root/name/'artifacts/report.json');assert report['manifestSha256']==sha(protocol/'manifest.json');rows=report['results'];assert len(rows)==expected
 assert {(r['caseId'],r['engine'],r['seed']) for r in rows}=={(f['id'],e,s) for f in cases for e in engines for s in m['seeds']}
 for r in rows:
  assert r['status']=='evaluated',r['id'];f=next(f for f in cases if f['id']==r['caseId']);scale=r['evaluation']['rootPot'] if f['objective']=='chip-ev' else sum(f['payouts']);assert r['gateScale']==scale;assert r['grade']==all(g<=.01*scale for g in r['evaluation']['gains'])
  assert all(math.isfinite(v) for key in ['value','bestResponse','gains'] for v in r['evaluation'][key]);assert all(abs(b-v-g)<1e-8 for b,v,g in zip(r['evaluation']['bestResponse'],r['evaluation']['value'],r['evaluation']['gains']))
  saved=read(root/name/'artifacts'/(r['id']+'.json'));assert len(saved['profile'])==r['queriedRows'];assert sum(not p['covered'] for p in saved['profile'])==r['untrainedRows']
  for p in saved['profile']:
   values=p['frequencies'];error=abs(sum(values)-1);max_probability_error=max(max_probability_error,error);policy_rows+=1;assert error<1e-12 and len(values)==len(p['actions']) and all(math.isfinite(v) and 0<=v<=1 for v in values)
 all_rows.append({'name':name,'slots':len(rows),'engines':{e:{'slots':sum(r['engine']==e for r in rows),'passes':sum(r['engine']==e and r['grade'] for r in rows),'failures':[{'id':r['id'],'gainFraction':max(r['evaluation']['gains'])/r['gateScale']} for r in rows if r['engine']==e and not r['grade']]} for e in engines}})
native_protocol=root/'export-v6-v1/artifacts';nm=read(native_protocol/'manifest.json')
for p,h in nm['sourceHashes'].items():assert sha(Path(p))==h,p
assert sha(native_protocol/'fixtures.json')==nm['fixturesSha256'] and sha(native_protocol/'traces.json')==nm['tracesSha256']
fixtures=read(native_protocol/'fixtures.json');traces={t['id']:t for t in read(native_protocol/'traces.json')};native=read(root/'replay-v6-v1/artifacts/report.json');assert len(native['results'])==len(fixtures)==240 and native['manifestSha256']==sha(native_protocol/'manifest.json')
assert native['counts']=={'expected-semantic-mismatch':1,'matched':217,'matched-with-unsupported-settlement':10,'mismatch':12}
checks=0;decisions=0;covered=[];short=[]
for row in native['results']:
 trace=traces[row['id']];assert trace['status']=='exported';progress=row.get('progress',row);d=progress.get('decisions',0);q=progress.get('integerRaiseQueries',0);assert q==sum(x['before']['queryMaximum']+1 for x in trace['steps'][:d]);checks+=q;decisions+=d
 if row['status'].startswith('matched'):
  assert d==len(trace['steps']);assert sum(row['settlement']['actual'])==sum(row['settlement']['expected'])
  if row['status']=='matched':assert row['settlement']['actual']==row['settlement']['expected']
 elif row['status']=='mismatch':
  error=json.loads(row['error']);assert error['field']=='minimum-raise';before=trace['steps'][progress['step']]['before'];p=before['actor'];current=max(before['bets']);other_can_exceed=any(i!=p and not before['folded'][i] and before['remaining'][i]+before['bets'][i]>current for i in range(len(before['bets'])))
  if not other_can_exceed:assert error['actual'] is None and error['expected'] is not None;covered.append(row['id'])
  else:assert row['id']=='authored-9way-button1-scale50-mixed' and before['call']==19 and not before['canRaise'];short.append(row['id'])
assert len(covered)==11 and len(short)==1
for f in fixtures:
 if 'independentlyExpected' in f:assert traces[f['id']]['settlement']['stacks']==f['independentlyExpected']
pkg=Path('output/solver-accuracy-broad/pokerkit-research-v1');install=read(pkg/'install-receipt.json');wheel=pkg/install['wheel'];assert sha(wheel)=='4e946cc5c48558a9a4583f3a00f13960bd5b719144643104642031552c59ec76';package_files=0
with zipfile.ZipFile(wheel) as archive:
 for name in archive.namelist():
  if name.startswith('pokerkit/') and name.endswith('.py'):assert (Path(install['target'])/name).read_bytes()==archive.read(name),name;package_files+=1
red=read(root/'folded-tier-pokerkit-v1/artifacts/report.json');green=read(root/'folded-tier-pokerkit-v2/artifacts/report.json');assert red['status']=='reproduced-local-defect' and green['status']=='local-fixed';assert red['localStacks']==[8,7,6,99,98] and green['localStacks']==[7,7,7,99,98]
terminal=read(root/'terminal-audit-v6-v1/artifacts/report.json');assert terminal['status']=='passed' and len(terminal['results'])==26;assert max(r['maxUtilityError'] for r in terminal['results'])<1e-10
full=read(root/'full-check-v6-v2/receipt.json');assert full['exitCode']==0;log=(root/'full-check-v6-v2/stdout.txt').read_text(encoding='utf8');assert '454 passed' in log and '71 passed' in log
for name in ['short-opening-tests-v1','typecheck-final-v1','legacy-save-green-v1','checkpoint-rule-tests-v1']:assert read(root/name/'receipt.json')['exitCode']==0
qa=read(root/'browser-qa-v6-v2/artifacts/result.json');assert qa['status']=='passed' and len(qa['checks'])==18 and not qa['errors']
compiled=read(root/'compiled-worker-v6-v2/artifacts/report.json');assert len(compiled['results'])==5 and not compiled['errors'] and all(r['status']=='passed' and r['rootBitwiseEqual'] and r['grade'] for r in compiled['results'])
hands=read(root/'practice-hands-v6-v1/artifacts/report.json');assert len(hands['results'])==3 and not hands['errors'] and all(r['status']=='passed' for r in hands['results']);decisions_ai=[d for r in hands['results'] for d in r['decisions'] if 'reply' in d];assert len(decisions_ai)==37
hand_inputs=read(root/'practice-hands-v6-v1/artifacts/frozen-inputs.json');worker_inputs=read(root/'compiled-worker-v6-v2/artifacts/frozen-inputs.json');assert hand_inputs['assets'][worker_inputs['worker']]==worker_inputs['workerSha256'];assert sha(Path('dist/assets')/worker_inputs['worker'])==worker_inputs['workerSha256']
oracle=read(root/'oracle-v6-v1/artifacts/crosscheck/report.json');assert oracle['status']=='passed' and len(oracle['results'])==2 and max(r['maxError'] for r in oracle['results'])<1e-9
result={'status':'passed','broadAccuracy':'partial','goalComplete':False,'engine':'general-range-dcfr-v6','policyRevision':'shared-general-profile-v6','historicalArtifactsUnchanged':len(historical),'previousReceipts':prior_receipts,'strategyMatrices':all_rows,'policyRows':policy_rows,'maximumProbabilitySumError':max_probability_error,'nativeRulesReplay':{'traces':240,'counts':native['counts'],'completedActionsIncludingPrefixes':decisions,'successfulIntegerRaiseQueries':checks,'coveredOpponentLabelBoundaries':covered,'shortOpeningVendorBoundary':short,'packagePythonFilesVerified':package_files,'exposureNote':'Fresh private-deal seeds plus predictable board-tie controls and exposed curated/regression fixtures; not240 unseen strategy games.'},'terminalAudit':{'cases':26,'worlds':sum(r['worlds'] for r in terminal['results']),'states':sum(r['states'] for r in terminal['results']),'terminals':sum(r['terminals'] for r in terminal['results']),'maxUtilityError':max(r['maxUtilityError'] for r in terminal['results'])},'fullSuiteTests':454,'fullSuiteFiles':71,'additionalShortOpeningTests':3,'headlessUiChecks':18,'compiledWorkerControls':5,'wholeHands':3,'workerDecisions':37,'uniformSelectedRows':sum(d['reply']['record']['solver']['selectedRowSource']=='uniform-untrained' for d in decisions_ai),'sameWholeHandFinalWorkerAsset':True,'oracleProfiles':2,'maxOracleError':max(r['maxError'] for r in oracle['results']),'persistenceOnlyChangesAfterFirstAcceptance':production_changes,'ordinaryPracticeGradingEnabled':False,'boundary':'Concrete payoff defect fixed and historical replay isolated. Native rules comparison retains explicit exclusions; strategy matrices retain failures. Broad preflop and coherent whole-hand equilibrium quality remain unverified.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({k:result[k] for k in ['status','broadAccuracy','historicalArtifactsUnchanged','terminalAudit','oracleProfiles','maxOracleError']}))

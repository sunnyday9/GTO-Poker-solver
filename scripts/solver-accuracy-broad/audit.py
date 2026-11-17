from pathlib import Path
import hashlib,json,math
root=Path('output/solver-accuracy-broad');target=root/'audit-v1.json';assert not target.exists()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
prior_path=Path('output/solver-accuracy-texas/final-delivery-receipt.json');assert sha(prior_path)=='bc98ae6d5225471698cb34664b22d230edd5448e250f162d8b77aa645615e32e';prior=read(prior_path)
for path,entry in prior['artifacts'].items():assert sha(Path(path))==entry['sha256'],path
for name in ['baseline-v1','exposed-paired-v1','fresh-v5-v1']:
 protocol=root/name;m=read(protocol/'manifest.json')
 for path,h in m['sourceHashes'].items():assert sha(protocol/'source'/path)==h,path
candidate=root/'fresh-v5-v1';m=read(candidate/'manifest.json');assert sha(candidate/'cases.json')==m['casesSha256'];assert sha(candidate/'input-receipt.json')==m['inputReceiptSha256']
for path,h in m['sourceHashes'].items():
 if path.startswith('src/'):assert sha(Path(path))==h,path
scope=read(Path(m['candidateScope']['path']));assert sha(Path(m['candidateScope']['path']))==m['candidateScope']['sha256']
assert scope['policyRevision']=='shared-general-profile-v5' and not scope['scope']['strategyGrading']
assert hashlib.sha256(json.dumps(scope['policySources'],separators=(',',':')).encode()).hexdigest()==scope['policySourceDigest']
for path,h in scope['policySources'].items():assert sha(Path(path))==h,path
cases=read(candidate/'cases.json');report=read(root/'fresh-v5-results-v1/artifacts/report.json');assert report['manifestSha256']==sha(candidate/'manifest.json')
expected={(f['id'],engine,seed) for f in cases for engine in ['candidate','baseline'] for seed in m['seeds']};assert len(report['results'])==len(expected)==40
assert expected=={(r['caseId'],r['engine'],r['seed']) for r in report['results']}
policy_rows=0;max_sum_error=0
for r in report['results']:
 assert r['status']=='evaluated',r['id'];f=next(f for f in cases if f['id']==r['caseId']);scale=r['evaluation']['rootPot'] if f['objective']=='chip-ev' else sum(f['payouts']);assert scale==r['gateScale'];assert r['grade']==all(v<=.01*scale for v in r['evaluation']['gains'])
 for field in ['value','bestResponse','gains']:assert all(math.isfinite(v) for v in r['evaluation'][field])
 assert all(abs(b-v-g)<1e-8 for b,v,g in zip(r['evaluation']['bestResponse'],r['evaluation']['value'],r['evaluation']['gains']))
 row=read(root/'fresh-v5-results-v1/artifacts'/(r['id']+'.json'));assert len(row['profile'])==r['queriedRows'];assert sum(not p['covered'] for p in row['profile'])==r['untrainedRows']
 for p in row['profile']:
  values=p['frequencies'];error=abs(sum(values)-1);max_sum_error=max(max_sum_error,error);policy_rows+=1;assert len(values)==len(p['actions']) and len(set(p['actions']))==len(p['actions']) and all(math.isfinite(v) and 0<=v<=1 for v in values) and error<1e-12
fixed=read(root/'fixed-update-comparison-v1.json');assert fixed['status']=='passed' and len(fixed['results'])==11 and all(r['equal'] for r in fixed['results'])
v5fixed=read(root/'fixed-v5-v1/artifacts/report.json');assert len(v5fixed['pairs'])==11 and all(r['canonicalStateEqual'] and r['rootEqual'] and r['bothCompleted'] for r in v5fixed['pairs'])
cap=read(root/'cache-cap-v1/artifacts/report.json');assert cap['nodes']==8192 and cap['diagnostics']['phase']=='update-budget'
symmetry=read(root/'symmetry-oracle-v1/artifacts/report.json');assert symmetry['status']=='passed' and len(symmetry['results'])==2 and max(r['maxError'] for r in symmetry['results'])<1e-9
oracles=[]
for name,path in [('old','oracle-crosscheck-v2/artifacts/report.json'),('fresh','fresh-oracle-v1/artifacts/crosscheck/report.json')]:
 r=read(root/path);assert r['status']=='passed';oracles.extend(r['results'])
assert len(oracles)==5 and all(r['maxError']<1e-9 for r in oracles)
check=read(root/'full-check-v1/receipt.json');assert check['exitCode']==0
check_text=(root/'full-check-v1/stdout.txt').read_text(encoding='utf8');assert '447 passed' in check_text and '68 passed' in check_text
qa=read(root/'browser-qa-v1/artifacts/result.json');assert qa['status']=='passed' and len(qa['checks'])==17 and not qa['errors']
compiled=read(root/'compiled-external-v1/artifacts/report.json');assert len(compiled['results'])==3 and not compiled['errors'] and all(r['status']=='passed' and r['grade'] and r['rootBitwiseEqual'] for r in compiled['results'])
hands=read(root/'practice-hands-v1/artifacts/report.json');assert len(hands['results'])==3 and not hands['errors'] and all(r['status']=='passed' for r in hands['results'])
hand_rows=[]
for r in hands['results']:
 decisions=[d for d in r['decisions'] if 'reply' in d];hand_rows.append({'seed':r['case']['seed'],'workerDecisions':len(decisions),'uniformSelectedRows':sum(d['reply']['record']['solver']['selectedRowSource']=='uniform-untrained' for d in decisions),'maximumCumulativeContinuationFallback':max(d['reply']['record']['fallback'] for d in decisions)})
curves=read(root/'offline-curves-v5-v1/artifacts/report.json');assert len(curves['results'])==4 and all(r['status']=='evaluated' for r in curves['results'])
for r in curves['results']:assert r['grade']==all(v<=.01*r['gateScale'] for v in r['evaluation']['gains'])
repro=read(root/'practice-repro-v1/artifacts/report.json');assert len(repro['results'])==2 and all(r['status']=='completed' for r in repro['results'])
paired=[]
for c in (r for r in report['results'] if r['engine']=='candidate'):
 b=next(r for r in report['results'] if r['engine']=='baseline' and r['caseId']==c['caseId'] and r['seed']==c['seed']);paired.append({'caseId':c['caseId'],'seed':c['seed'],'candidateGrade':c['grade'],'baselineGrade':b['grade'],'candidateGainFraction':max(c['evaluation']['gains'])/c['gateScale'],'baselineGainFraction':max(b['evaluation']['gains'])/b['gateScale']})
result={'status':'passed','broadAccuracy':'partial','goalComplete':False,'engine':'general-range-dcfr-v5','policyRevision':'shared-general-profile-v5','preservedPriorArtifacts':len(prior['artifacts']),'policyRows':policy_rows,'maximumProbabilitySumError':max_sum_error,'candidatePasses':sum(r['candidateGrade'] for r in paired),'baselinePasses':sum(r['baselineGrade'] for r in paired),'paired':paired,'candidateFailures':[r for r in paired if not r['candidateGrade']],'oracleProfiles':len(oracles),'maximumOracleGainError':max(r['maxError'] for r in oracles),'symmetryMaximumError':max(r['maxError'] for r in symmetry['results']),'cacheFixedUpdateControls':11,'v5FixedUpdateControls':11,'tests':447,'testFiles':68,'headlessUiChecks':17,'compiledExternalControls':3,'wholeHands':hand_rows,'oldUntrainedQueriesStillUntrained':sum(r['record']['solver']['selectedRowSource']=='uniform-untrained' for r in repro['results']),'offlineCurves':[{k:r[k] for k in ['seconds','seed','grade','evaluation']} for r in curves['results']],'ordinaryPracticeGradingEnabled':False,'boundary':'Engineering/audit checks pass; one fresh ICM failure plus exposed failures and sparse preflop continuations remain. Cumulative fallback counts unknown visits during training, not final exact reach-weighted unknown-policy mass. Portable OpenSpiel independently verifies BR on supplied graphs, not all NLHE rules.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({k:result[k] for k in ['status','broadAccuracy','goalComplete','preservedPriorArtifacts','candidatePasses','baselinePasses','oracleProfiles','maximumOracleGainError','oldUntrainedQueriesStillUntrained']}))

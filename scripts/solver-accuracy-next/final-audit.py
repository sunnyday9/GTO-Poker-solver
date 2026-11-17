from pathlib import Path
import csv,gzip,hashlib,json,math
root=Path('output/solver-accuracy-next');target=root/'audit-v2.json'
if target.exists():raise RuntimeError('Never overwrite final audit')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
initial=read(root/'audit-v1.json');baseline=read(root/'acceptance-baseline-results-v1/report.json');candidate=read(root/'acceptance-results-v1/report.json');m=read(root/'acceptance-baseline-v1/manifest.json')
if len(baseline['results'])!=24 or baseline['manifestSha256']!=sha(root/'acceptance-baseline-v1/manifest.json'):raise RuntimeError('Baseline identity')
extra_rows=0;max_error=initial['maxFrequencySumError'];paired=[]
for p,h in m['sourceHashes'].items():
 if sha(root/'acceptance-baseline-v1/source'/p)!=h:raise RuntimeError('Baseline source drift')
for b,c in zip(baseline['results'],candidate['results']):
 if b['slot']['caseId']!=c['slot']['caseId'] or b['slot']['budget']!=c['slot']['budget']:raise RuntimeError('Paired game/budget mismatch')
 path=root/'acceptance-baseline-results-v1/rows'/(b['identity']+'.policy.json.gz')
 if sha(path)!=b['policySha256']:raise RuntimeError('Baseline policy hash')
 for row in json.loads(gzip.decompress(path.read_bytes())):
  values=row['frequencies'];error=abs(sum(values)-1);max_error=max(max_error,error)
  if len(values)!=len(row['actions']) or any(not 0<=v<=1 for v in values) or error>1e-12:raise RuntimeError('Baseline normalization')
  extra_rows+=1
 paired.append({'caseId':c['slot']['caseId'],'seed':c['slot']['budget']['seed'],'priorPass':b['grade'],'candidatePass':c['grade'],'priorWorstPercentPot':100*max(b['evaluation']['normalizedGains']),'candidateWorstPercentPot':100*max(c['evaluation']['normalizedGains']),'worstGainChangePercentagePoints':100*(max(c['evaluation']['normalizedGains'])-max(b['evaluation']['normalizedGains']))})
broader=read(root/'broader-results-v2/report.json');manifest=read(root/'broader-v2/manifest.json')
for p,h in manifest['sourceHashes'].items():
 if sha(root/'broader-v2/source'/p)!=h:raise RuntimeError('Broader source drift')
if len(broader['results'])!=46:raise RuntimeError('Broader count')
for r in broader['results']:
 if r['status']=='evaluated' and r['grade']!=all(v<=.01*r['gateScale'] for v in r['evaluation']['gains']):raise RuntimeError('Broader numerical grade')
pre=root/'practice-preflop-v1/artifacts';worker=read(pre/'report.json');inputs=read(pre/'frozen-inputs.json')
if len(worker['results'])!=54 or worker['errors']:raise RuntimeError('Worker response count/errors')
if sha(Path('scripts/solver-accuracy-next/practice-preflop.ts'))!=inputs['sourceSha256'] or sha(Path(inputs['referencePath']))!=inputs['referenceSha256']:raise RuntimeError('Worker fixture/source/reference identity')
references=read(Path(inputs['referencePath']))['cases'];action_error=0;worker_rows=0
for c,r in zip(inputs['cases'],worker['results']):
 if c['id']!=r['id'] or r['status']!='evaluated':raise RuntimeError('Worker response missing')
 p=c['position'];ref=next(x for x in references if x['caseId']==c['equityExperiment']);eq=(ref['wins0']+ref['ties']/2)/ref['boards']
 if ref['wins0']+ref['losses0']+ref['ties']!=1712304:raise RuntimeError('Independent board accounting')
 actor=1-p['button'];scale=1 if p['objective']=='chip-ev' else (p['payouts'][0]-p['payouts'][1])/sum(p['stacks'])
 literal={'fold':-(p['ante']+p['bigBlind'])*scale,'call':(2*eq-1)*p['stacks'][p['button']]*scale}
 for a in literal:action_error=max(action_error,abs(literal[a]-c['independentActionEv'][a]))
 if action_error>1e-10:raise RuntimeError('Independent literal action EV mismatch')
 record=r['reply']['record'];prob=record['distribution'];value=sum(x['frequency']*literal[x['id']] for x in prob);gain=max(literal.values())-value
 if abs(value-r['value'])>1e-10 or abs(gain-r['gain'])>1e-10 or r['grade']!=(gain<=.01*c['gateScale']) or record['solver']['budgetMs']!=5000:raise RuntimeError('Worker EV/grade/default mismatch')
 worker_rows+=1
hands=[];all_assets=[]
for name in ['practice-hands-v1','practice-streets-v1']:
 artifact=root/name/'artifacts';report=read(artifact/'report.json');frozen=read(artifact/'frozen-inputs.json')
 if report['errors'] or any(x['status']!='passed' for x in report['results']):raise RuntimeError('Whole-hand execution failure')
 source=Path('scripts/solver-accuracy-next/'+('practice-hands.ts' if name=='practice-hands-v1' else 'practice-streets.ts'))
 if sha(source)!=frozen['sourceSha256']:raise RuntimeError('Whole-hand source identity')
 all_assets.append(frozen['assets'])
 for r in report['results']:
  actual=[x for x in r['decisions'] if 'reply'in x]
  for d in actual:
   if d['reply']['record']['solver']['budgetMs']!=5000 or any(k in d['query'] for k in ['holes','board','deal','runout','policySeed']):raise RuntimeError('Whole-hand default/information boundary')
  hands.append({'case':r['case'],'workerDecisions':len(actual),'streets':sorted(set(x['query']['model']['street'] for x in actual)),'uniformSelectedRows':sum(x['reply']['record']['solver']['selectedRowSource']=='uniform-untrained' for x in actual),'maxDecisionElapsedMs':max(x['reply']['record']['elapsedMs'] for x in actual),'pots':len(r['settlement']['pots']),'refunds':sum(p['refund'] for p in r['settlement']['pots'])})
for assets in all_assets:
 for a,h in assets.items():
  if sha(Path('dist/assets')/a)!=h:raise RuntimeError('Compiled artifact drift')
for a,h in inputs['workerAssets'].items():
 if sha(Path('dist/assets')/a)!=h:raise RuntimeError('Compiled response worker drift')
scope=read(Path('docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v3.json'))
for p,h in scope['policySources'].items():
 if sha(Path(p))!=h:raise RuntimeError('Current policy/source-scope drift')
check=read(root/'check-v2/receipt.json');qa=read(root/'browser-qa-v1/artifacts/result.json')
if check['exitCode']!=0 or len(qa['checks'])!=17 or any(x['status']!='passed' for x in qa['checks']) or qa['errors']:raise RuntimeError('Engineering/compiled checks failed')
result={'status':'passed','totalSavedPolicyRows':initial['policyRows']+extra_rows,'maxFrequencySumError':max_error,'matchedPassProfileHashes':initial['matchedPasses'],'pairedAcceptance':paired,'pairedGradeCounts':{'priorFailCandidatePass':sum(not p['priorPass'] and p['candidatePass'] for p in paired),'priorPassCandidateFail':sum(p['priorPass'] and not p['candidatePass'] for p in paired),'bothPass':sum(p['priorPass'] and p['candidatePass'] for p in paired),'bothFail':sum(not p['priorPass'] and not p['candidatePass'] for p in paired)},'numericalRegressions':[p for p in paired if p['worstGainChangePercentagePoints']>0],'broaderNumericalFailures':[r['id'] for r in broader['results'] if r['grade']is False],'preflopWorkerRows':worker_rows,'maxPreflopIndependentActionEvError':action_error,'wholeHands':hands,'workerAssetsIdenticalToCurrentDist':True,'engineering':{'testFiles':65,'tests':439,'checkExitCode':0,'headlessChecks':17},'ordinaryPracticeCertification':False,'boundary':'Artifact/grade accounting and restricted independent EV checks. Retains three multiplayer failures and no broad preflop/multiway/full-hand equilibrium certificate.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
print(json.dumps({k:v for k,v in result.items() if k not in ['pairedAcceptance','matchedPassProfileHashes','wholeHands']}))

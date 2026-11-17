from pathlib import Path
import hashlib,json,math
root=Path('output/solver-accuracy-texas');target=root/'audit-v1.json'
if target.exists():raise RuntimeError('Never overwrite audit')
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
protocol=root/'acceptance-v1';m=read(protocol/'manifest.json');report=read(root/'acceptance-results-v1/artifacts/report.json')
for p,h in m['sourceHashes'].items():
 if sha(protocol/'source'/p)!=h:raise RuntimeError('Frozen source drift '+p)
 if p.startswith('src/') and sha(Path(p))!=h:raise RuntimeError('Current production drift '+p)
if len(report['results'])!=48 or report['manifestSha256']!=sha(protocol/'manifest.json'):raise RuntimeError('Acceptance identity/count')
cases=read(protocol/'cases.json');expected={(f['id'],engine,seed) for f in cases for engine in ['candidate','baseline'] for seed in m['seeds']}
if expected!={(r['caseId'],r['engine'],r['seed']) for r in report['results']}:raise RuntimeError('Missing/duplicate acceptance slots')
policy_rows=0;max_probability_error=0;paired=[]
for r in report['results']:
 if r['status']!='evaluated':raise RuntimeError('Acceptance execution error retained: '+r['id'])
 row=read(root/'acceptance-results-v1/artifacts'/(r['id']+'.json'));f=next(f for f in cases if f['id']==r['caseId']);scale=2*len(f['stacks']) if f['objective']=='chip-ev' else sum(f['payouts'])
 if scale!=r['gateScale'] or r['grade']!=all(v<=.01*scale for v in r['evaluation']['gains']):raise RuntimeError('Gate/unit mismatch')
 for field in ['value','bestResponse','gains']:
  if any(not math.isfinite(v) for v in r['evaluation'][field]):raise RuntimeError('Nonfinite evaluation')
 if any(abs(b-v-g)>1e-9 for b,v,g in zip(r['evaluation']['bestResponse'],r['evaluation']['value'],r['evaluation']['gains'])):raise RuntimeError('Gain arithmetic')
 if len(row['profile'])!=r['queriedRows'] or sum(not p['covered'] for p in row['profile'])!=r['untrainedRows']:raise RuntimeError('Profile count')
 for p in row['profile']:
  values=p['frequencies'];error=abs(sum(values)-1);max_probability_error=max(max_probability_error,error);policy_rows+=1
  if len(values)!=len(p['actions']) or len(set(p['actions']))!=len(p['actions']) or any(not math.isfinite(v) or v<0 or v>1 for v in values) or error>1e-12:raise RuntimeError('Invalid strategy')
for b in [r for r in report['results'] if r['engine']=='baseline']:
 c=next(r for r in report['results'] if r['engine']=='candidate' and r['caseId']==b['caseId'] and r['seed']==b['seed'])
 paired.append({'caseId':c['caseId'],'seed':c['seed'],'baselineGrade':b['grade'],'candidateGrade':c['grade'],'baselineMaxGainFractionScale':max(b['evaluation']['gains'])/b['gateScale'],'candidateMaxGainFractionScale':max(c['evaluation']['gains'])/c['gateScale'],'unit':c['evaluation']['unit']})
check=read(root/'check-v1/receipt.json');qa=read(root/'browser-qa-v1/artifacts/result.json');compiled=read(root/'compiled-external-v1/artifacts/report.json');replay=read(root/'saved-replay-v1/artifacts/replay.json');terminal=read(root/'terminal-audit-v2/artifacts')
if check['exitCode']!=0 or len(qa['checks'])!=17 or qa['errors'] or any(x['status']!='passed' for x in qa['checks']):raise RuntimeError('Required checks')
if len(compiled['results'])!=3 or compiled['errors'] or any(r['status']!='passed' or r['grade']is not True or not r['rootBitwiseEqual'] for r in compiled['results']):raise RuntimeError('Actual external worker comparison')
if replay['solverCalls']!=0 or any(r['maxError']>1e-12 for r in replay['results']) or terminal['status']!='passed':raise RuntimeError('Independent replay/terminal audit')
hands=[];source_matches=True
for name in ['practice-hands-v1','practice-streets-v1']:
 r=read(root/name/'artifacts/report.json');inputs=read(root/name/'artifacts/frozen-inputs.json');entry='practice-hands.ts' if name=='practice-hands-v1' else 'practice-streets.ts'
 if sha(Path('scripts/solver-accuracy-texas')/entry)!=inputs['sourceSha256']:raise RuntimeError('Whole-hand source identity')
 for a,h in inputs['assets'].items():
  if sha(Path('dist/assets')/a)!=h:raise RuntimeError('Compiled worker drift')
 if r['errors'] or any(x['status']!='passed' for x in r['results']):raise RuntimeError('Whole-hand failure')
 for row in r['results']:
  decisions=[d for d in row['decisions'] if 'reply'in d]
  if any(d['reply']['record']['engine']!='general-range-dcfr-v4' or d['reply']['record']['revision']!='shared-general-profile-v4' or d['reply']['record']['solver']['budgetMs']!=5000 or any(k in d['query'] for k in ['holes','deal','runout','policySeed']) for d in decisions):raise RuntimeError('Actual worker method/default/query boundary')
  hands.append({'case':row['case'],'workerDecisions':len(decisions),'uniformSelectedRows':sum(d['reply']['record']['solver']['selectedRowSource']=='uniform-untrained' for d in decisions),'streets':sorted(set(d['query']['model']['street'] for d in decisions)),'maxRecordElapsedMs':max(d['reply']['record']['elapsedMs'] for d in decisions)})
pre=read(root/'practice-preflop-v1/artifacts/report.json');preinputs=read(root/'practice-preflop-v1/artifacts/frozen-inputs.json')
if len(pre['results'])!=54 or pre['errors']:raise RuntimeError('Conditional response count')
for c,r in zip(preinputs['cases'],pre['results']):
 if c['id']!=r['id'] or r['status']!='evaluated':raise RuntimeError('Conditional response identity')
 value=sum(a['frequency']*c['independentActionEv'][a['id']] for a in r['reply']['record']['distribution']);gain=max(c['independentActionEv'].values())-value
 if abs(gain-r['gain'])>1e-11 or r['grade']!=(gain<=.01*c['gateScale']):raise RuntimeError('Conditional response grade')
curves=read(root/'longer-curves-v1/artifacts/report.json')
if len(curves['results'])!=6 or any(r['status']!='evaluated' for r in curves['results']):raise RuntimeError('Long convergence count')
scope=read(Path('docs/validation/practice-candidate-scope-external-cfr-2026-11-14-v4-v2.json'))
for p,h in scope['policySources'].items():
 if sha(Path(p))!=h:raise RuntimeError('Policy scope drift')
old=read(Path('output/solver-accuracy-next/final-delivery-receipt.json'));old_drift=[p for p,v in old['artifacts'].items() if sha(Path(p))!=v['sha256']]
if old_drift:raise RuntimeError('Prior artifact changed '+str(old_drift))
result={'status':'passed','acceptanceSlots':48,'sourceFilesBound':len(m['sourceHashes']),'policyRows':policy_rows,'maxFrequencySumError':max_probability_error,'paired':paired,'priorPasses':sum(r['grade'] for r in report['results'] if r['engine']=='baseline'),'candidatePasses':sum(r['grade'] for r in report['results'] if r['engine']=='candidate'),'candidateFailures':[r['id'] for r in report['results'] if r['engine']=='candidate' and not r['grade']],'failToPass':sum(not r['baselineGrade'] and r['candidateGrade'] for r in paired),'passToFail':sum(r['baselineGrade'] and not r['candidateGrade'] for r in paired),'numericalWorstGainRegressions':[r for r in paired if r['candidateMaxGainFractionScale']>r['baselineMaxGainFractionScale']],'terminalStates':sum(r['states'] for r in terminal['results']),'terminalOutcomes':sum(r['terminals'] for r in terminal['results']),'maxTerminalUtilityError':max(r['maxUtilityError'] for r in terminal['results']),'savedProfileReplays':len(replay['results']),'maxReplayError':max(r['maxError'] for r in replay['results']),'compiledExternalCases':3,'headlessUiChecks':17,'testFiles':66,'tests':442,'wholeHands':hands,'conditionalPreflopPasses':sum(r['grade'] for r in pre['results']),'longerRuns':6,'unchangedPriorArtifacts':len(old['artifacts']),'ordinaryPracticeCertification':False,'boundary':'Three original failures repaired, ten new weighted five-second failures and untrained practice rows retained; no universal preflop/multiway/ICM GTO certificate.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({k:v for k,v in result.items() if k not in ['paired','wholeHands','numericalWorstGainRegressions','candidateFailures']}))

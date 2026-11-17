from pathlib import Path
import csv,datetime,difflib,hashlib,json
root=Path.cwd();out=root/'output/solver-accuracy-texas';target=out/'final-delivery-receipt.json'
if target.exists():raise RuntimeError('Never overwrite final receipt')
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
audit=read(out/'audit-v1.json');prior=read(root/'output/solver-accuracy-next/final-delivery-receipt.json');baseline=out/'baseline-v1';m=read(baseline/'manifest.json')
if audit['status']!='passed' or read(out/'ablation-replay-audit.json')['status']!='passed':raise RuntimeError('Audits incomplete')
for p,h in m['sourceHashes'].items():
 if sha(baseline/'source'/p)!=h:raise RuntimeError('Baseline source drift')
for p in ['tests/general-solver.test.ts','tests/training-support.test.ts','tests/practice-comparison.test.ts']:
 if sha(baseline/'maintained-tests'/Path(p).name)!=prior['frozenSourceHashes'][p]:raise RuntimeError('Old maintained-test preservation failed')
for p,h in read(out/'acceptance-v1/manifest.json')['sourceHashes'].items():
 if p.startswith('src/') and sha(root/p)!=h:raise RuntimeError('Post-acceptance production drift')
patch=[]
paths=['src/solver/general-solver.ts','src/solver/external-cfr.ts','src/practice/shared-policy.ts','src/practice/session.ts','src/practice/training-support.ts','src/ui/GeneralSolverWorkspace.tsx','tests/general-solver.test.ts','tests/training-support.test.ts','tests/practice-comparison.test.ts','tests/external-cfr.test.ts']
for name in paths:
 old=baseline/'source'/name if name.startswith('src/') else baseline/'maintained-tests'/Path(name).name
 a=old.read_text(encoding='utf8').splitlines(keepends=True) if old.exists() else [];b=(root/name).read_text(encoding='utf8').splitlines(keepends=True)
 patch.extend(difflib.unified_diff(a,b,fromfile='a/'+name if a else '/dev/null',tofile='b/'+name))
(out/'implementation.patch').write_text(''.join(patch),encoding='utf8')
rows=[]
def add(study,r,identity,unit=None,scale=None,gains=None,grade_basis='independent finite-game gain'):
 d=r.get('diagnostics',{});rows.append({'study':study,'identity':identity,'status':r.get('status'),'grade':r.get('grade'),'gradeBasis':grade_basis,'unit':unit,'scale':scale,'gains':json.dumps(gains),'updates':d.get('updates'),'phase':d.get('phase'),'elapsedMs':r.get('elapsedMs',r.get('trainingMs'))})
acceptance=read(out/'acceptance-results-v1/artifacts/report.json')
for r in acceptance['results']:add('new-weighted-acceptance',r,r['id'],r['evaluation']['unit'],r['gateScale'],r['evaluation']['gains'])
for study in ['repro-v1','balanced-v1','external-v1','five-second-v1','repro-replay-v1','balanced-replay-v1','external-replay-v1']:
 for r in read(out/study/'artifacts/report.json')['results']:add('development-'+study,r,r['id'],r['evaluation']['unit'],r['gateScale'],r['evaluation']['gains'])
curves=read(out/'longer-curves-v1/artifacts/report.json')
for r in curves['results']:add('exposed-longer-curves',r,r['id']+'-s'+str(r['seconds']),r['evaluation']['unit'],r['evaluation']['rootPot'],r['evaluation']['gains'])
compiled=read(out/'compiled-external-v1/artifacts/report.json')
for r in compiled['results']:add('actual-compiled-root-plus-replay',r,r['id'],r['evaluation']['unit'],r['gateScale'],r['evaluation']['gains'],'compiled root equality; independent Node replay profile')
for name in ['practice-hands-v1','practice-streets-v1']:
 for r in read(out/name/'artifacts/report.json')['results']:add(name,r,str(r['case']['seed']),grade_basis='execution-only; no strategy grade')
pre=read(out/'practice-preflop-v1/artifacts/report.json')
for r in pre['results']:add('compiled-conditional-preflop',r,r['id'],r.get('unit'),r.get('gateScale'),[r.get('gain')],'exact conditional root EV; two reused equity experiments')
for name in ['practice-repro-v1','practice-repro-v2']:
 for r in read(out/name/'artifacts/report.json')['results']:add(name,r,str(r['seed']),grade_basis='coverage probe; no strategy grade')
with (out/'case-results-v1.csv').open('x',newline='',encoding='utf8') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
sources={p:sha(root/p) for p in prior['frozenSourceHashes']}
for folder in ['src','scripts/solver-accuracy-texas','tests']:
 for p in (root/folder).rglob('*'):
  if p.is_file() and p.suffix in ['.ts','.tsx','.py','.mjs','.json']:sources[p.relative_to(root).as_posix()]=sha(p)
files={}
for p in out.rglob('*'):
 if p.is_file() and not any(x.startswith('isolated-profile') or x.startswith('profile-') for x in p.relative_to(out).parts):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for base in ['docs/research/solver-accuracy-texas','.scratch/solver-accuracy-texas']:
 for p in (root/base).rglob('*.md'):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for name in ['docs/adr/0006-external-action-sampling.md','docs/validation/practice-candidate-scope-external-cfr-2026-11-14-v4.json','docs/validation/practice-candidate-scope-external-cfr-2026-11-14-v4-v2.json']:
 p=root/name;files[name]={'sha256':sha(p),'bytes':p.stat().st_size}
receipt={'schema':'riverlab.texas-informed-repair-delivery.v1','completedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'userFacingDate':'2026-11-14','userTimezone':'Asia/Shanghai','stageStatus':'complete','strategyAccuracyStatus':'partial','engine':'general-range-dcfr-v4','practiceRevision':'shared-general-profile-v4','defaultMilliseconds':5000,'informationSetCap':250000,'externalMaximumActiveRangeCombos':64,'externalMaximumVisits':4096,'externalOpponentExploration':.1,'publicSourcePins':{'TexasSolver':'00f4f16d1c11af53d3b32d04f27432616d50cdde','OpenSpiel':'4956843d7375e29a4c986425c66f897d7ac15340'},'originalFailureControls':{'fixedUpdates':10000,'beforePasses':0,'balancedOnlyPasses':1,'externalPasses':3,'fiveSecondPasses':3,'compiledExternalPasses':3},'newWeightedAcceptance':{'slots':48,'perEngine':24,'priorPasses':10,'candidatePasses':14,'candidateFailures':10,'failToPass':4,'passToFail':0,'numericalRegressions':len(audit['numericalWorstGainRegressions'])},'longerExposedControls':{'slots':6,'passes':sum(r['grade'] for r in curves['results']),'seconds':[15,60],'notDefault':True},'engineering':{'testFiles':66,'tests':442,'checkExitCode':0,'headlessUiChecks':17,'wholeHands':len(audit['wholeHands']),'wholeHandWorkerDecisions':sum(r['workerDecisions'] for r in audit['wholeHands']),'uniformSelectedRows':sum(r['uniformSelectedRows'] for r in audit['wholeHands']),'conditionalPreflopPasses':54},'audit':{'policyRows':audit['policyRows'],'maxProbabilitySumError':audit['maxFrequencySumError'],'terminalStates':audit['terminalStates'],'terminalOutcomes':audit['terminalOutcomes'],'maxTerminalUtilityError':audit['maxTerminalUtilityError'],'savedProfileReplays':3,'maxReplayError':0,'exactAblationReplays':9,'unchangedPriorArtifacts':1792},'ordinaryPracticeGradingEnabled':False,'ownerDataUsed':False,'visibleWindowsUsed':False,'previousReceiptSha256':sha(root/'output/solver-accuracy-next/final-delivery-receipt.json'),'frozenSourceHashes':sources,'artifacts':files,'caseCsvRows':len(rows),'boundary':'Original three failures repaired; ten weighted five-second failures and untrained practice rows retained. No broad preflop, multiplayer, ICM or full-hand GTO certificate.'}
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'artifacts':len(files),'sourceFiles':len(sources),'csvRows':len(rows),'strategyAccuracyStatus':'partial'}))

from pathlib import Path
import datetime,difflib,hashlib,json,re,shutil
root=Path.cwd();out=root/'output/solver-accuracy-rules-replay';target=out/'progress-receipt-v1.json';assert not target.exists()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
audit=read(out/'audit-v1.json');assert audit['status']=='passed' and not audit['goalComplete']
frozen=out/'exposed-regression-v6-v1';m=read(frozen/'manifest.json')
for p,h in m['sourceHashes'].items():
 if p.startswith('src/'):assert sha(root/p)==h,p
sources={};snapshot=out/'candidate-final-v6-v1';assert not snapshot.exists();snapshot.mkdir()
for folder in ['src','tests','scripts/solver-accuracy-rules-replay']:
 for p in (root/folder).rglob('*'):
  if p.is_file() and '__pycache__' not in p.parts:
   name=p.relative_to(root).as_posix();dst=snapshot/'source'/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);sources[name]=sha(dst)
(snapshot/'manifest.json').write_text(json.dumps({'schema':'riverlab.corrected-pot-final-source.v1','sourceHashes':sources,'strategyCoreProtocol':{'path':'output/solver-accuracy-rules-replay/exposed-regression-v6-v1/manifest.json','sha256':sha(frozen/'manifest.json')},'scope':{'path':'docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json','sha256':sha(root/'docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json')}},indent=2)+'\n',encoding='utf8')
baseline=out/'baseline-v5-v1/source';patch=[]
for name in ['src/solver/holdem.ts','src/solver/general-solver.ts','src/solver/session-solver.ts','src/practice/shared-policy.ts','src/practice/session.ts','src/practice/legacy-settlement.ts','src/practice/training-support.ts','src/analysis/snapshot-validation.ts','tests/general-solver.test.ts','tests/practice-comparison.test.ts','tests/training-support.test.ts','tests/pot-eligibility.test.ts','tests/practice-settlement-version.test.ts','tests/settlement-checkpoint-context.test.ts','tests/short-opening-reopen.test.ts','tests/fixtures/legacy-pot-tier-session.json','tests/fixtures/legacy-pot-tier-checkpoint.json','docs/adr/0008-pot-eligibility-before-integer-splitting.md','docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json']:
 old=baseline/name;new=root/name;a=old.read_text(encoding='utf8').splitlines(keepends=True) if old.exists() else [];b=new.read_text(encoding='utf8').splitlines(keepends=True);patch.extend(difflib.unified_diff(a,b,fromfile='a/'+name if a else '/dev/null',tofile='b/'+name))
(out/'implementation-v1.patch').write_text(''.join(patch),encoding='utf8')
files={}
for p in out.rglob('*'):
 if p.is_file() and '__pycache__' not in p.parts and not any(part=='isolated-profile' or re.fullmatch(r'profile-\d+',part) for part in p.relative_to(out).parts):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for base in ['docs/research/solver-accuracy-rules-replay','.scratch/solver-accuracy-rules-replay']:
 for p in (root/base).rglob('*.md'):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for name in ['CONTEXT.md','docs/adr/0008-pot-eligibility-before-integer-splitting.md','docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json','docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v2.json']:
 p=root/name;files[name]={'sha256':sha(p),'bytes':p.stat().st_size}
result={'schema':'riverlab.rules-payoff-accuracy-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'engineeringStageStatus':'complete','broadAccuracyStatus':'partial','goalStatus':'active','goalComplete':False,'engine':'general-range-dcfr-v6','practiceRevision':'shared-general-profile-v6','defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'correctedDefect':'Folded contribution tiers with identical eligible players no longer receive separately rounded integer awards.21 splits7/7/7; genuinely different sidepots remain separate.','historicalPracticeResultsPreserved':True,'unfinishedCheckpointPayoffMixingPrevented':True,'strategyMatrices':audit['strategyMatrices'],'nativeRulesReplay':audit['nativeRulesReplay'],'terminalAudit':audit['terminalAudit'],'engineering':{'fullSuiteTests':454,'fullSuiteFiles':71,'additionalTargetedTests':3,'finalTypecheckExitCode':0,'headlessUiChecks':18,'actualCompiledWorkerControls':5,'completeAuthoredHands':3,'actualWorkerDecisions':37,'uniformSelectedRows':audit['uniformSelectedRows']},'independentBestResponse':{'profiles':2,'maximumError':audit['maxOracleError']},'historicalArtifactsPreserved':audit['historicalArtifactsUnchanged'],'previousReceiptSha256':sha(root/'output/solver-accuracy-broad/progress-receipt-v1.json'),'frozenSourceHashes':sources,'artifacts':files,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Concrete utility defect and save/checkpoint compatibility corrected. Native oracle exclusions and five-second strategy failures retained. Full broad hidden-range/preflop/coherent whole-hand GTO verification remains open; conditional range-vector research is the next frontier.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sourceFiles':len(sources),'artifacts':len(files),'broadAccuracyStatus':'partial','goalStatus':'active'}))

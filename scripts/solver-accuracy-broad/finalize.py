from pathlib import Path
import datetime,difflib,hashlib,json,re
root=Path.cwd();out=root/'output/solver-accuracy-broad';target=out/'progress-receipt-v1.json';assert not target.exists()
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
audit=read(out/'audit-v1.json');chain=read(out/'artifact-chain-audit-v1.json');assert audit['status']==chain['status']=='passed'
prior=read(root/'output/solver-accuracy-texas/final-delivery-receipt.json');baseline=out/'baseline-v1';frozen=read(out/'fresh-v5-v1/manifest.json')
for path,h in frozen['sourceHashes'].items():
 if path.startswith('src/'):assert sha(root/path)==h,path
# Restore exact old test bytes only to a new evidence folder, checking against
# the prior hash receipt; never modify the maintained test backwards.
oldtests=out/'prior-test-reconstruction-v1';assert not oldtests.exists();oldtests.mkdir()
for filename in ['general-solver.test.ts','practice-comparison.test.ts']:
 path='tests/'+filename;s=(root/path).read_text(encoding='utf8')
 if filename=='general-solver.test.ts':s=s.replace("  const v4=structuredClone(session),cached=current(v4).moves[0].policy!;cached.engine='general-range-dcfr-v4';cached.revision='shared-general-profile-v4';\n  expect(current(restore(JSON.stringify(v4))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v4',revision:'shared-general-profile-v4',supplied:true});\n",'')
 s=s.replace('general-range-dcfr-v5','general-range-dcfr-v4').replace('shared-general-profile-v5','shared-general-profile-v4');b=s.replace('\n','\r\n').encode();assert hashlib.sha256(b).hexdigest()==prior['frozenSourceHashes'][path];(oldtests/filename).write_bytes(b)
backup=baseline/'maintained-tests/training-support.test.ts';assert sha(backup)==prior['frozenSourceHashes']['tests/training-support.test.ts'];(oldtests/backup.name).write_bytes(backup.read_bytes())
patch=[]
paths=['src/solver/cards.ts','src/solver/general-solver.ts','src/solver/range-profile.ts','src/practice/session.ts','src/practice/shared-policy.ts','src/practice/training-support.ts','tests/general-solver.test.ts','tests/practice-comparison.test.ts','tests/training-support.test.ts','tests/public-state-cache.test.ts','tests/flop-symmetry.test.ts','docs/adr/0007-simultaneous-flop-observations.md','docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json']
for name in paths:
 old=baseline/'source'/name if name.startswith('src/') else oldtests/Path(name).name if name.startswith('tests/') else Path('__absent_old_file__')
 a=old.read_text(encoding='utf8').splitlines(keepends=True) if old.exists() else [];b=(root/name).read_text(encoding='utf8').splitlines(keepends=True);patch.extend(difflib.unified_diff(a,b,fromfile='a/'+name if a else '/dev/null',tofile='b/'+name))
(out/'implementation-v1.patch').write_text(''.join(patch),encoding='utf8')
sources={}
for folder in ['src','tests','scripts/solver-accuracy-broad']:
 for p in (root/folder).rglob('*'):
  if p.is_file() and '__pycache__' not in p.parts:sources[p.relative_to(root).as_posix()]=sha(p)
files={}
for p in out.rglob('*'):
 if p.is_file() and '__pycache__' not in p.parts and not any(part=='isolated-profile' or re.fullmatch(r'profile-\d+',part) for part in p.relative_to(out).parts):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for base in ['docs/research/solver-accuracy-broad','.scratch/solver-accuracy-broad']:
 for p in (root/base).rglob('*.md'):files[p.relative_to(root).as_posix()]={'sha256':sha(p),'bytes':p.stat().st_size}
for path in ['docs/adr/0007-simultaneous-flop-observations.md','docs/validation/practice-candidate-scope-public-cache-2026-11-14-v4-v3.json','docs/validation/practice-candidate-scope-flop-symmetry-2026-11-14-v5-v1.json']:
 p=root/path;files[path]={'sha256':sha(p),'bytes':p.stat().st_size}
result={'schema':'riverlab.broad-accuracy-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'engineeringStage':'public-state acceleration and atomic-flop symmetry','engineeringStageStatus':'complete','broadAccuracyStatus':'partial','goalStatus':'active','goalComplete':False,'engine':'general-range-dcfr-v5','practiceRevision':'shared-general-profile-v5','defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'cacheFixedUpdateControls':11,'v5FixedUpdateControls':11,'exposedCachePaired':{'baselinePasses':15,'candidatePasses':22,'perEngine':24},'freshAcceptance':{'slots':40,'perEngine':20,'candidatePasses':19,'baselinePasses':19,'candidateFailures':1,'manifestSha256':sha(out/'fresh-v5-v1/manifest.json')},'offlineExposedCurves':{'slots':4,'passes':3,'both60SecondSeedsPass':True,'nonmonotonic':True},'independentBrProfiles':5,'maximumBrError':audit['maximumOracleGainError'],'flopSymmetryMaximumError':audit['symmetryMaximumError'],'tests':447,'testFiles':68,'headlessUiChecks':17,'compiledRootReplayControls':3,'wholeHands':3,'wholeHandWorkerDecisions':sum(r['workerDecisions'] for r in audit['wholeHands']),'newUniformSelectedRows':sum(r['uniformSelectedRows'] for r in audit['wholeHands']),'oldAuthoredQueriesStillUntrained':audit['oldUntrainedQueriesStillUntrained'],'preservedHistoricalArtifacts':chain['uniqueUnchangedArtifacts'],'previousReceiptSha256':sha(root/'output/solver-accuracy-texas/final-delivery-receipt.json'),'frozenSourceHashes':sources,'artifacts':files,'ownerDataUsed':False,'visibleWindowsUsed':False,'projectDependenciesChanged':False,'boundary':'Full user goal remains active. One fresh five-second ICM failure, exposed failures, broad preflop continuation uncertainty and whole-hand strategy accuracy remain. Rules-oracle research is qualified only by its explicit API probes/exclusions, not a completed production replay adapter.'}
target.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'artifacts':len(files),'sourceFiles':len(sources),'broadAccuracyStatus':result['broadAccuracyStatus'],'goalStatus':result['goalStatus']}))

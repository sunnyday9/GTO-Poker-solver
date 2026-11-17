"""Seal the complete stage only after every planned phase and audit is terminal."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import datetime,hashlib,json,shutil
read=lambda p:json.loads(p.read_text(encoding='utf8'))
def sha(p):
 h=hashlib.sha256()
 with p.open('rb')as f:
  while block:=f.read(1024*1024):h.update(block)
 return h.hexdigest()
root=Path('output/solver-accuracy-root-index');target=root/'progress-receipt-v1.json';audit_path=root/'preservation-audit-v1.json';snapshot=root/'final-source-v1'
assert not any(p.exists()for p in [target,audit_path,snapshot])
parent=Path('output/solver-accuracy-branch-sampling/progress-receipt-v1.json');assert sha(parent)=='d901d9895406fb50f1dff5e901dd6a7d407a643aa5891a3e6592e38d64bb4171'
previous=read(parent);parents=[parent]+[Path(p)for p in previous['preservationAudit']['priorReceiptHashes']]
for n,h in previous['preservationAudit']['priorReceiptHashes'].items():assert sha(Path(n))==h
historical={}
for rp in parents:
 for n,v in read(rp)['artifacts'].items():
  h=v['sha256']if isinstance(v,dict)else v;assert n not in historical or historical[n]==h;historical[n]=h
assert len(historical)==30362
resolutions=previous['preservationAudit']['historicalPathResolutions'];assert set(resolutions)=={'CONTEXT.md'}
for n,v in resolutions.items():assert historical[n]==v['historicalSha256']and sha(Path(v['preservedAt']))==v['historicalSha256']and sha(Path(n))==v['liveSha256']
def check(item):
 n,h=item;p=Path(resolutions[n]['preservedAt'])if n in resolutions else Path(n);assert sha(p)==h,'Historical drift '+n
with ThreadPoolExecutor(max_workers=4)as pool:
 for i,_ in enumerate(pool.map(check,historical.items()),1):
  if i%3000==0:print(json.dumps({'historicalVersionsVerified':i,'total':len(historical)}),flush=True)
assert len(previous['sourceHashes'])==662
for n,h in previous['sourceHashes'].items():assert sha(Path(n))==h,'Parent source drift '+n
protocol=root/'matrix-v1';m=read(protocol/'manifest.json');assert sha(protocol/'manifest.json')=='37846cc09872ba79337f2084bc6d9ee0a8897cf733c3613bbdba1fba939c89a9'and len(m['sourceHashes'])==682
for n,h in m['sourceHashes'].items():assert sha(protocol/'source'/n)==h and sha(Path(n))==h,'Training source drift '+n
for n,h in m['inputs'].items():assert sha(protocol/n)==h,'Training input drift '+n
for n,h in m['inheritedInputProvenance'].items():assert sha(Path(n))==h
repair=root/'reference-repair-protocol-v1';rm=read(repair/'manifest.json');assert sha(repair/'manifest.json')=='2b87d51aa8cab4e87eeca8ed4f7ecbc7db2087c3a5607d94165b4c1995e93fa2'and len(rm['sourceHashes'])==687
for n,h in rm['sourceHashes'].items():assert sha(repair/'source'/n)==h and sha(Path(n))==h,'Repair source drift '+n
expected_red={'schedule-red-v1':1,'reference-repair-red-v1':1,'root-coverage-command-v1':1}
for folder,code in expected_red.items():assert read(root/folder/'receipt.json')['exitCode']==code
required=['bootstrap-command-v1','schedule-green-v1','schedule-green-v2','selector-controls-v1','selector-controls-v2','rational-controls-v1','wrapper-controls-v1','poker-controls-v1','finite-adapter-controls-v1','typecheck-v1','typecheck-v2','typecheck-v3','typecheck-v4','typecheck-v5','typecheck-v6','typecheck-v7','freeze-v1','rules-export-v1','rules-replay-v1','reference-repair-green-v1','reference-repair-freeze-v1','recovery-command-v1','recovery-audit-command-v1','interim-analysis-command-v1','finite-analysis-command-v1','interim-broad-analysis-command-v1','finite-witness-v1','replay-smoke-finite-v1','analysis-command-v1','summary-command-v1','replay-merge-command-v1']
for folder in required:assert read(root/folder/'receipt.json')['exitCode']==0,folder
for folder in ['actual-dispatch-controls-v1','actual-external-controls-v1','typecheck-v8','typecheck-v9','typecheck-v10','typecheck-v11','root-coverage-command-v2']:assert read(root/folder/'receipt.json')['exitCode']==0,folder
witness=read(root/'finite-witness-v1/artifacts/report.json')
for n,h in witness['sourceHashes'].items():assert sha(Path(n))==h,'Witness source drift '+n
actual_dispatch=read(root/'actual-dispatch-controls-v1/artifacts/report.json');assert len(actual_dispatch['checks'])==30
for n,h in actual_dispatch['sourceHashes'].items():assert sha(Path(n))==h,'Actual-dispatch qualifier source drift '+n
actual_external=read(root/'actual-external-controls-v1/artifacts/report.json');assert len(actual_external['checks'])==2
for n,h in actual_external['sourceHashes'].items():assert sha(Path(n))==h,'Pure external qualifier source drift '+n
coverage=read(root/'root-coverage-command-v2/artifacts/report.json');assert len(coverage['records'])==64 and len(coverage['pairs'])==32
for n,h in coverage['sourceHashes'].items():assert sha(Path(n))==h,'Coverage helper source drift '+n
for folder in ['schedule-red-source-v1','reference-red-source-v1','root-coverage-source-v1']:
 for n,h in read(root/folder/'manifest.json').items():assert sha(root/folder/n)==h
rules=read(root/'rules-replay-v1/artifacts/report.json');assert rules['counts']=={'matched':56}
analysis=read(root/'analysis-v1/report.json');assert analysis['plannedProfiles']==280 and analysis['plannedTrainingJobs']==140 and not analysis['pendingPhases']and analysis['measuredProfiles']+len(analysis['resourceOrExecutionRows'])==280
rows=[];jobs=[]
for phase in m['phaseOrder']:
 report=read(root/(phase+'-results-v1')/'artifacts/report.json');assert len(report['results'])==m['phases'][phase]['outputs']and len(report['jobs'])==m['phases'][phase]['jobs'];rows.extend(report['results']);jobs.extend(report['jobs'])
 expected=0 if all(r['status']=='evaluated'for r in report['results'])and all(j['childExitCode']==0 for j in report['jobs'])else 1
 assert read(root/(phase+'-results-v1')/'receipt.json')['exitCode']==expected
assert len(rows)==280 and len(jobs)==140
assert sum(f['measuredComparisons']for f in analysis['families'].values())==sum(len(r['attacks'])for r in analysis['results'])
errors=[r for r in rows if r['status']=='evaluation-failure'and r.get('error')=='Error: Invalid ICM inputs.'];assert len(errors)==16
recovery=read(root/'recovery-command-v1/artifacts/report.json');ra=read(root/'recovery-audit-v1/report.json');assert recovery['planned']==recovery['measured']==ra['supplementalProfiles']==16 and ra['primaryEvaluationErrorsRetained']==16 and recovery['trainingUpdates']==0
assert {(r['slot'],r['output'])for r in errors}=={(r['slot'],r['output'])for r in recovery['records']}
replay=read(root/'replay-v1/report.json');assert replay['planned']==280 and replay['measured']==analysis['measuredProfiles']and all(c['status']in ['passed','not-measured']for c in replay['checks'])
for group in range(12):assert read(root/f'replay-group-{group}-v1/receipt.json')['exitCode']==0
scope=Path('docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json');assert sha(scope)=='04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4'
for n,h in read(scope)['policySources'].items():assert sha(Path(n))==h
assets=read(Path('output/solver-accuracy-contested-betting/compiled-assets-v1/manifest.json'))
for n,h in assets['compiledAssets'].items():assert sha(Path(n))==h
oracle=read(Path('output/solver-accuracy-contested-betting/oracle-integrity-v1/report.json'));install=read(Path('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'))
for n,h in oracle['installedSourceHashes'].items():assert sha(Path(install['target'])/n)==h
assert Path('docs/research/solver-accuracy-root-index/outcome.md').is_file()and Path('.scratch/solver-accuracy-root-index/issues/01-next-accuracy-frontier.md').is_file()and Path('docs/research/solver-accuracy-root-index/convergence-boundary-audit.md').is_file()
summary=read(root/'summary-v1/report.json');control_reports={name:read(root/folder/'artifacts/report.json')for name,folder in [('selector','selector-controls-v2'),('rational','rational-controls-v1'),('wrapper','wrapper-controls-v1'),('poker','poker-controls-v1'),('finiteAdapter','finite-adapter-controls-v1'),('referenceRepair','reference-repair-green-v1'),('actualDispatch','actual-dispatch-controls-v1'),('pureExternalDispatch','actual-external-controls-v1')]}
paths={Path(n)for n in rm['sourceHashes']};paths.update(p for folder in ['scripts/solver-accuracy-root-index','docs/research/solver-accuracy-root-index','.scratch/solver-accuracy-root-index']for p in Path(folder).rglob('*')if p.is_file()and'__pycache__'not in p.parts)
sources={}
for p in sorted(paths):
 d=snapshot/'source'/p;d.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,d);sources[p.as_posix()]=sha(d)
audit={'status':'passed','priorReceiptHashes':{p.as_posix():sha(p)for p in parents},'historicalArtifactVersionsPreserved':len(historical),'historicalArtifactsMatchFinalState':len(historical)-1,'historicalArtifactPathsUnchanged':len(historical)-1,'historicalPathResolutions':resolutions,'parentSourceFilesUnchanged':662,'protocolSourceFilesMatchLive':{'matrix-v1':682,'reference-repair-protocol-v1':687},'frozenInputsAndCopiedWeightsMatch':True,'inheritedInputProvenanceMatch':True,'scopeSourcesMatchLive':True,'compiledAssetsMatchParentTestedReceipts':len(assets['compiledAssets']),'oracleInstalledSourcesStillMatchWheel':len(oracle['installedSourceHashes']),'unexplainedMismatches':[],'navigation':'Fresh mutable Ctemp riverlab-root-index-nav-6489wx0t only; old284node partial pre-path-qualified graph, known collisions and absent current semantics. Expanded chance/random/index/outcome/cfr/state, BFS267found30shown at1000tokens and saved dead-end. Accidental empty root reflection moved into current navigation-observation evidence; no historical graph mutated.'}
audit_path.write_text(json.dumps(audit,indent=2)+'\n',encoding='utf8');artifacts={p.as_posix():{'sha256':sha(p),'bytes':p.stat().st_size}for p in sorted(root.rglob('*'))if p.is_file()and'__pycache__'not in p.parts}
receipt={'schema':'riverlab.root-index-progress.v1','createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'previousGoalTurn':'progress','broadAccuracyStatus':'partial','goalComplete':False,'goalControllerStatusAtRecording':'active','productionEngine':'general-range-dcfr-v9','productionPracticeRevision':'shared-general-profile-v9','productionChanged':False,'prototypeAdopted':False,'defaultMilliseconds':5000,'ordinaryPracticeGradingEnabled':False,'ordinaryPracticeCellsUngraded':64,'sourceBoundInheritedSoftwareEvidence':previous['sourceBoundInheritedSoftwareEvidence'],'mechanicalControls':control_reports,'quality':analysis,'supplementalOracleRecovery':{'results':recovery,'independentArithmeticAudit':ra,'primaryErrorsRetained':True,'trainingUpdates':0},'lookupOnlyReplay':replay,'independentRulesCounts':rules['counts'],'summary':summary,'trainingJobs':jobs,'retainedFailures':{'expectedRedExitCodes':expected_red,'sourceSnapshots':['schedule-red-source-v1','reference-red-source-v1'],'primaryOracleEvaluationErrors':16,'explanation':'The root-clock red control and independent chip-EV oracle initialization red control remain retained. All140trainingjobs/280primaryoutputs,16supplementalrecoveredprofiles, capacity/time/process/unstarted outcomes and no-promotion boundaries remain in scope.'},'nextTicket':'.scratch/solver-accuracy-root-index/issues/01-next-accuracy-frontier.md','priorReceiptSha256':sha(parent),'sourceHashes':sources,'preservationAudit':audit,'artifacts':artifacts,'ownerDataUsed':False,'visibleAppsUsed':False,'projectDependenciesChanged':False,'postProcessingOverlap':'Post-freeze oracle repair/typechecks/interim audits and recovery may overlap background training/evaluation. Achieved work counts and wall times are descriptive; no isolated-performance or statistical method-difference claim.','decision':'Keep broad accuracy goal active and partial. Source-bound root-index expectation improvement, restricted finite numerical flags and absent attacks do not establish broad GTO quality. No production adoption; fresh optimized legal responses and actual-dispatch/re-solving evidence remain required.','boundary':analysis['boundary']}
receipt['rootCoverageDiagnostic']={'report':'output/solver-accuracy-root-index/root-coverage-command-v2/artifacts/report.json','sha256':sha(root/'root-coverage-command-v2/artifacts/report.json'),'checkpoints':64,'matchedPairs':32,'retainedInitialNormalizationFailure':True,'strategyWeightsChanged':False,'boundary':'Frozen root lookups and normalized declared priors; not joint-compatible posterior mass or accuracy evidence.'}
receipt['retainedFailures']['sourceSnapshots'].append('root-coverage-source-v1')
receipt['retainedFailures']['coverageHelperFailure']='Read-only diagnostic initially assumed raw compiled range weights summed to one. Corrected to actual normalized base.priors; no strategy or payoff changed.'
target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf8');print(json.dumps({'receipt':str(target),'sha256':sha(target),'sources':len(sources),'artifacts':len(artifacts),'historicalVersionsPreserved':len(historical)}),flush=True)

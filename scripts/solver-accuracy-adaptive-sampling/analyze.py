from pathlib import Path
import hashlib,json
root=Path('output/solver-accuracy-adaptive-sampling');out=root/'analysis-v1';assert not out.exists();out.mkdir()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
stages={};slots=0
for name,method in [('development','adaptive'),('selective','selective'),('acceptance','selective')]:
 path=root/({'development':'development-results-v1','selective':'selective-results-v1','acceptance':'acceptance-results-v1'}[name])/'artifacts/report.json'
 rows=json.loads(path.read_text())['results'];assert all(r['childExitCode']==0 for r in rows);slots+=len(rows);pairs=[];execution=[]
 for r in rows:
  if r['method']!='v7':continue
  s=next(x for x in rows if x['method']==method and (x['id'],x['seed'],x['budgetKind'])==(r['id'],r['seed'],r['budgetKind']))
  if r['status']=='evaluated':
   gain=lambda x:max(x['evaluation']['gains'])/x['scale']*100
   pairs.append({'id':r['id'],'seed':r['seed'],'budgetKind':r['budgetKind'],'baselineMaxGainPercent':gain(r),'candidateMaxGainPercent':gain(s),'baselinePass':r['grade'],'candidatePass':s['grade'],'baselineUpdates':r['diagnostics']['updates'],'candidateUpdates':s['diagnostics']['updates'],'worlds':s['evaluation']['worlds'],'publicNodes':s['evaluation']['nodes'],'candidateTargets':s['diagnostics'].get('externalTargets',[])})
  else:
   assert s['status']=='execution-only'
   execution.append({'id':r['id'],'baselineCoverage':r['probeCoverage'],'candidateCoverage':s['probeCoverage'],'baselineUpdates':r['diagnostics']['updates'],'candidateUpdates':s['diagnostics']['updates']})
 summaries={}
 for kind in sorted(set(x['budgetKind'] for x in pairs)):
  a=[x for x in pairs if x['budgetKind']==kind];summaries[kind]={'pairs':len(a),'baselinePass':sum(x['baselinePass'] for x in a),'candidatePass':sum(x['candidatePass'] for x in a),'improved':sum(x['candidateMaxGainPercent']<x['baselineMaxGainPercent'] for x in a),'newGateRegressions':sum(x['baselinePass'] and not x['candidatePass'] for x in a)}
 stages[name]={'sourceReportSha256':sha(path),'summaries':summaries,'pairs':pairs,'executionOnly':execution}
result={'status':'partial','timedProcesses':slots,'allChildExitCodesZero':True,'stages':stages,'varianceControl':json.loads((root/'variance-check-v1/artifacts/report.json').read_text()),'productionChanged':False,'prototypeAdopted':False,'decision':'Reject all-narrow adaptive rule. Selective candidate merits a separately versioned production integration with worker/save validation; its eight fresh failures and missing broad postflop coverage remain.','boundary':'Exact unilateral gains certify only these finite authored river games. Execution coverage is not quality. Exposed development and fresh acceptance are distinct; all cases are now exposed. No broad multiplayer/ICM GTO claim.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({n:v['summaries'] for n,v in stages.items()}))

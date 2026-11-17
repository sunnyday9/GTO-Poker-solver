from pathlib import Path
import json
root=Path('output/solver-accuracy-support-correction');out=root/'analysis-v1';assert not out.exists();out.mkdir()
rows=json.loads((root/'validation-results-v1/artifacts/report.json').read_text(encoding='utf8'))['results'];assert len(rows)==28 and all(r['childExitCode']==0 for r in rows)
summaries=[]
for r in rows:
 e=r.get('evaluation');p=[v for k,v in r.get('probeCoverage',{}).items() if not k.endswith('board0')];d=r['diagnostics'];summaries.append({'id':r['id'],'cohort':r['cohort'],'method':r['method'],'seed':r['seed'],'maxMs':r['maxMs'],'grade':r['grade'],'maximumGainFraction':max(e['gains'])/r['scale'] if e else None,'updates':d['updates'],'phase':d['phase'],'rootCovered':d['rootCovered'],'rootTotal':d['rootTotal'],'postflopProbeCovered':sum(v['covered'] for v in p),'postflopProbes':sum(v['total'] for v in p)})
groups={}
for r in summaries:
 key=r['cohort']+':'+r['method'];g=groups.setdefault(key,{'passed':0,'failed':0,'ungraded':0});g['ungraded' if r['grade'] is None else 'passed' if r['grade'] else 'failed']+=1
regressions=[]
for r in summaries:
 if r['method']=='v7' and r['grade'] is False:
  previous=next((s for s in summaries if s['method']=='v6' and (s['id'],s['seed'],s['maxMs'])==(r['id'],r['seed'],r['maxMs'])),None)
  if previous and previous['grade'] is True:regressions.append({'id':r['id'],'seed':r['seed'],'maxMs':r['maxMs'],'v6GainFraction':previous['maximumGainFraction'],'v7GainFraction':r['maximumGainFraction']})
report={'status':'partial','rows':summaries,'counts':groups,'newGateRegressions':regressions,'productionEstimatorRepair':'Own-average support correction integrated/versioned; mean correctness is distinct from strategy gates.','decision':'Retain every finite failure and one new ICM gate regression; broad accuracy not verified and all ordinary categories remain ungraded. Investigate mixed-support sampling and downstream coverage next, without retuning fresh cases as acceptance.','boundary':'Fresh finite acceptance variations now exposed. True only for declared river game and utility scale; broad probes are not quality grades.'};(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({'groups':groups,'regressions':regressions}))

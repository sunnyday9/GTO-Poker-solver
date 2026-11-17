from pathlib import Path
import json
root=Path('output/solver-accuracy-branch-sampling');m=json.loads((root/'matrix-v1/manifest.json').read_text(encoding='utf8'));reports=[]
for phase in m['phaseOrder']:
 p=root/(phase+'-results-v1')
 if(p/'receipt.json').exists():reports.append(json.loads((p/'artifacts/report.json').read_text(encoding='utf8')))
rows=[r for d in reports for r in d['results']]
print(json.dumps({'completedPhases':len(reports),'plannedPhases':len(m['phaseOrder']),'outputs':len(rows),'evaluated':sum(r['status']=='evaluated'for r in rows),'other':[{k:r.get(k)for k in ['slot','output','status','error']}for r in rows if r['status']!='evaluated']}))

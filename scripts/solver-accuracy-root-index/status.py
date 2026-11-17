from pathlib import Path
import collections,json
root=Path('output/solver-accuracy-root-index');m=json.loads((root/'matrix-v1/manifest.json').read_text(encoding='utf8'));rows=[];jobs=[];phases=[]
for phase in m['phaseOrder']:
 p=root/(phase+'-results-v1')
 if(p/'receipt.json').exists():
  r=json.loads((p/'artifacts/report.json').read_text(encoding='utf8'));rows.extend(r['results']);jobs.extend(r['jobs']);phases.append(phase)
print(json.dumps({'completedPhases':len(phases),'plannedPhases':len(m['phaseOrder']),'completedJobs':len(jobs),'plannedJobs':140,'completedProfiles':len(rows),'plannedProfiles':280,'rowStatuses':dict(collections.Counter(r['status']for r in rows)),'nonzeroChildExits':sum(j['childExitCode']!=0 for j in jobs),'lastCompletedPhase':phases[-1]if phases else None}))

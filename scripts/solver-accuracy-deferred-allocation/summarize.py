"""Descriptive comparison of every frozen allocation/output cell."""
from pathlib import Path
import collections,csv,json,sys
root=Path('output/solver-accuracy-deferred-allocation')
report=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True)
fields=['slot','id','allocation','representation','budgetKind','output','status','updates','numericRows','validatedMenus','rowsNeverUpdated','stop','computeMs','sampledHeapMB','nonrootTrainedVisitPercent','coverageBasis','worstPlayer','worstDeviation','lowerPercent','pointPercent','upperPercent']
rows=[]
for r in report['results']:
 d=r['diagnostics'];w=r['worst'];cov=r['nonrootCoverage']
 rows.append({**{k:r[k]for k in ['slot','id','allocation','representation','budgetKind','output','status','computeMs','coverageBasis']},**{k:d[k]for k in ['updates','numericRows','validatedMenus','rowsNeverUpdated']},'stop':d['phase'],'sampledHeapMB':r['maximumObservedTrainingHeap']/2**20,'nonrootTrainedVisitPercent':100*cov['trainedVisitRate']if cov['trainedVisitRate']is not None else None,'worstPlayer':w['player'],'worstDeviation':w['deviation'],'lowerPercent':w['lowerPercent'],'pointPercent':w['pointPercent'],'upperPercent':w['upperPercent']})
for r in report['resourceOrExecutionRows']:rows.append({k:r.get(k)for k in fields})
with(out/'profiles.csv').open('w',encoding='utf8',newline='')as f:
 writer=csv.DictWriter(f,fieldnames=fields);writer.writeheader();writer.writerows(sorted(rows,key=lambda r:(r['slot'],r['output'])))
groups={}
for name in ['allocation','representation','budgetKind','output']:
 groups[name]={}
 for v in sorted(set(r[name]for r in rows)):
  subset=[r for r in rows if r[name]==v];counts=collections.Counter(r['status']for r in subset)
  groups[name][v]={'profiles':len(subset),'counts':dict(counts)}
# Deduplicate output readers before reporting training work or memory.
training={r['slot']:r for r in rows if r['status']in ['failure-demonstrated','unresolved']}
pairs=[]
for slot,r in sorted(training.items()):
 pair=[p for p in rows if p['slot']==slot and p['status']in ['failure-demonstrated','unresolved']]
 if len(pair)==2:
  by={p['output']:p for p in pair};pairs.append({'slot':slot,'id':r['id'],'allocation':r['allocation'],'representation':r['representation'],'budgetKind':r['budgetKind'],'averageWorstLowerPercent':by['average']['lowerPercent'],'currentWorstLowerPercent':by['current']['lowerPercent'],'currentMinusAverageWorstLowerPercent':by['current']['lowerPercent']-by['average']['lowerPercent']})
result={'status':'partial','groups':groups,'uniqueMeasuredTrainingJobs':len(training),'trainingJobs':list(training.values()),'sameCheckpointDescriptivePairs':pairs,'boundary':'Worst-attack differences are descriptive and can involve different attackers. No statistical gain-difference or speedup claim. Output coverage bases differ. One compute/memory record per training job; profiles.csv contains both readers.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
print(json.dumps({'groups':groups,'uniqueMeasuredTrainingJobs':len(training)}))

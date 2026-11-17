from pathlib import Path
import collections,csv,json,sys
report=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'));out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True)
fields=['slot','id','family','cohort','evaluationKind','enumerate','representation','budgetKind','output','status','restrictedNumericalGateMet','updates','numericRows','validatedMenus','rowsNeverUpdated','stop','computeMs','sampledHeapMB','completedCalls','completedTerminals','sampledDecisions','enumeratedNodes','maximumEpisodeCalls','meanCallsPerCompletedEpisode','nonrootTrainedVisitPercent','coverageBasis','worstPlayer','worstDeviation','lowerPercent','pointPercent','upperPercent']
rows=[]
for r in report['results']:
 d=r['diagnostics'];w=r['worst'];work=d['completedWork'];peak=d.get('maximumEpisodeWork');cov=r.get('nonrootCoverage')
 row={**{k:r[k]for k in ['slot','id','family','cohort','evaluationKind','enumerate','representation','budgetKind','output','status','restrictedNumericalGateMet','computeMs','coverageBasis']},**{k:d[k]for k in ['updates','numericRows','validatedMenus','rowsNeverUpdated']},'stop':d['phase'],'sampledHeapMB':r['maximumObservedTrainingHeap']/2**20,'completedCalls':work['calls']if work else None,'completedTerminals':work['terminals']if work else None,'sampledDecisions':work['sampledDecisions']if work else None,'enumeratedNodes':work['enumeratedNodes']if work else None,'maximumEpisodeCalls':peak['calls']if peak else None,'meanCallsPerCompletedEpisode':work['calls']/d['updates']if work and d['updates']else None,'nonrootTrainedVisitPercent':100*cov['trainedVisitRate']if cov and cov['trainedVisitRate']is not None else None,'worstPlayer':w['player'],'worstDeviation':w['deviation'],'lowerPercent':w['lowerPercent'],'pointPercent':w['pointPercent'],'upperPercent':w['upperPercent']};rows.append(row)
for r in report['resourceOrExecutionRows']:rows.append({k:r.get(k)for k in fields})
with(out/'profiles.csv').open('w',encoding='utf8',newline='')as f:
 writer=csv.DictWriter(f,fieldnames=fields);writer.writeheader();writer.writerows(sorted(rows,key=lambda r:(r['slot'],r['output'])))
groups={}
for field in ['family','enumerate','representation','budgetKind','output']:
 groups[field]={}
 for value in sorted(set(r[field]for r in rows)):
  subset=[r for r in rows if r[field]==value];groups[field][value]={'profiles':len(subset),'counts':dict(collections.Counter(r['status']for r in subset)),'restrictedNumericalGateMet':sum(bool(r.get('restrictedNumericalGateMet'))for r in subset)}
training={r['slot']:{k:v for k,v in r.items()if k not in ['output','worstPlayer','worstDeviation','lowerPercent','pointPercent','upperPercent','status','restrictedNumericalGateMet','nonrootTrainedVisitPercent','coverageBasis']}for r in rows if r['status']in ['failure-demonstrated','unresolved']}
pairs=[]
for slot in sorted(training):
 pair=[r for r in rows if r['slot']==slot and r['status']in ['failure-demonstrated','unresolved']]
 if len(pair)==2:
  by={r['output']:r for r in pair};pairs.append({'slot':slot,'id':training[slot]['id'],'enumerate':training[slot]['enumerate'],'representation':training[slot]['representation'],'budgetKind':training[slot]['budgetKind'],'averageWorstLowerPercent':by['average']['lowerPercent'],'currentWorstLowerPercent':by['current']['lowerPercent'],'currentMinusAverageWorstLowerPercent':by['current']['lowerPercent']-by['average']['lowerPercent']})
work_pairs=[]
for r in training.values():
 if r['enumerate']!='first':continue
 match=[q for q in training.values()if q['enumerate']=='none'and all(q[k]==r[k]for k in ['id','representation','budgetKind'])]
 if len(match)==1:
  q=match[0];work_pairs.append({'id':r['id'],'representation':r['representation'],'budgetKind':r['budgetKind'],'noneUpdates':q['updates'],'firstUpdates':r['updates'],'noneCalls':q['completedCalls'],'firstCalls':r['completedCalls'],'noneComputeMs':q['computeMs'],'firstComputeMs':r['computeMs'],'noneStop':q['stop'],'firstStop':r['stop']})
result={'status':'partial','groups':groups,'uniqueMeasuredTrainingJobs':len(training),'trainingJobs':list(training.values()),'sameCheckpointDescriptivePairs':pairs,'descriptiveMatchedWork':work_pairs,'boundary':'All groups retained. Worst-bound differences can involve different attackers and carry no statistical difference claim. Coverage bases differ. One timing/work/memory row per checkpoint, not per reader. Actual-v9 dispatched work is not instrumented or interchangeable with branch episode counts. Finite numerical gate flags are not ordinary-practice grades.'}
(out/'report.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8');print(json.dumps({'groups':groups,'uniqueMeasuredTrainingJobs':len(training)}))

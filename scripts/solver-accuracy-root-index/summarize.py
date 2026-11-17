from pathlib import Path
import collections,csv,json,sys
a=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'));out=Path(sys.argv[2]);assert not out.exists();out.mkdir(parents=True);rows=a['results'];groups={}
for key in ['family','rootMode','representation','budgetKind','output','seed']:
 groups[key]={}
 for r in rows:
  g=groups[key].setdefault(str(r[key]),{'profiles':0,'counts':collections.Counter(),'restrictedNumericalGateMet':0});g['profiles']+=1;g['counts'][r['status']]+=1;g['restrictedNumericalGateMet']+=r['restrictedNumericalGateMet']
unique={r['slot']:r for r in rows};jobs=[]
for r in unique.values():
 d=r['diagnostics'];w=d.get('completedWork')or{}
 jobs.append({k:r[k]for k in ['slot','id','family','seed','rootMode','representation','enumerate','budgetKind','computeMs']}|{'updates':d['updates'],'stop':d['phase'],'numericRows':d['numericRows'],'validatedMenus':d['validatedMenus'],'completedCalls':w.get('calls'),'sampledHeapMB':r['maximumObservedTrainingHeap']/1024**2})
paired={}
for r in rows:
 if r['enumerate']=='production':continue
 k=tuple(r[v]for v in ['id','seed','representation','budgetKind','output']);paired.setdefault(k,{})[r['rootMode']]=r
pairs=[]
for key,p in paired.items():
 if set(p)!={'cycle','uniform'}:continue
 c,u=p['cycle'],p['uniform'];pairs.append(dict(zip(['id','seed','representation','budgetKind','output'],key))|{'cycleStatus':c['status'],'uniformStatus':u['status'],'cycleWorstLowerPercent':c['worst']['lowerPercent'],'uniformWorstLowerPercent':u['worst']['lowerPercent'],'uniformMinusCycleWorstLowerPercent':u['worst']['lowerPercent']-c['worst']['lowerPercent'],'cycleRestrictedNumericalGateMet':c['restrictedNumericalGateMet'],'uniformRestrictedNumericalGateMet':u['restrictedNumericalGateMet'],'cycleUpdates':c['diagnostics']['updates'],'uniformUpdates':u['diagnostics']['updates']})
report={'status':'partial','groups':groups,'uniqueMeasuredTrainingJobs':len(jobs),'trainingJobs':jobs,'descriptiveMatchedPairs':pairs,'boundary':'Raw audited result accounting. Matched seed/root contrasts are descriptive, not confidence intervals for method differences or independent draws of all poker. No absent-attack passes; restricted finite flags and all resource/unstarted rows stay separate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
fields=['slot','id','family','seed','rootMode','representation','enumerate','budgetKind','output','status','restrictedNumericalGateMet']
with(out/'profiles.csv').open('w',newline='',encoding='utf8')as f:
 w=csv.DictWriter(f,fieldnames=fields+['worstLowerPercent','worstPointPercent','worstUpperPercent']);w.writeheader()
 for r in rows:w.writerow({k:r[k]for k in fields}|{'worstLowerPercent':r['worst']['lowerPercent'],'worstPointPercent':r['worst']['pointPercent'],'worstUpperPercent':r['worst']['upperPercent']})
print(json.dumps({'groups':groups,'jobs':len(jobs),'descriptivePairs':len(pairs)}))

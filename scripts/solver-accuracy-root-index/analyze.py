"""Independent raw sampled-payoff audit and explicit finite-oracle accounting."""
from pathlib import Path
import collections,hashlib,json,math,statistics,struct,sys
ROOT=Path('output/solver-accuracy-root-index')
read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()

def root_pot(p):
 n=len(p['stacks']);left=list(p['stacks']);paid=[0]*n;bets=[0]*n;acted=set();street=0
 def post(actor,amount,live):
  v=min(left[actor],amount);left[actor]-=v;paid[actor]+=v
  if live:bets[actor]+=v
 for actor in range(n):post(actor,p['ante'],False)
 sb=p['button']if n==2 else(p['button']+1)%n;bb=(sb+1)%n
 post(sb,p['smallBlind'],True);post(bb,p['bigBlind'],True);actor=p['button']if n==2 else(bb+1)%n;current=p['bigBlind']
 for action in p['actions']:
  if action.startswith('r:'):target=int(action[2:]);assert target>current;amount=target-bets[actor];current=target;acted=set()
  elif action=='call':amount=current-bets[actor];assert amount>0
  elif action=='check':amount=0;assert current==bets[actor]
  else:raise AssertionError('Broad root accounting excludes folds/all-ins')
  assert 0<=amount<left[actor];left[actor]-=amount;paid[actor]+=amount;bets[actor]+=amount;acted.add(actor)
  if len(acted)==n and all(b==current for b in bets):street+=1;current=0;bets=[0]*n;acted=set();actor=(p['button']+1)%n
  else:actor=(actor+1)%n
 assert street=={'preflop':0,'flop':1,'turn':2,'river':3}[p['street']]
 return sum(paid)

def coverage(groups):
 result={k:sum(g[k]for g in groups)for k in ['visits','exact','abstract','untrained']}
 assert result['visits']==result['exact']+result['abstract']+result['untrained']
 result['trainedVisitRate']=(result['exact']+result['abstract'])/result['visits']if result['visits']else None
 return result

def world_count(f):
 # Enumerate the declared finite private law independently; no payoffs or BR.
 count=0;mass=0
 def walk(player,used,weight):
  nonlocal count,mass
  if player==len(f['ranges']):count+=1;mass+=weight;return
  for h in f['ranges'][player]:
   assert h['weight']>0 and len(set(h['cards']))==2
   if not used.intersection(h['cards']):walk(player+1,used.union(h['cards']),weight*h['weight'])
 walk(0,set(f['board']),1);assert count>0 and math.isfinite(mass)and mass>0
 return count,mass

def work_checks(r,c):
 d=r['diagnostics'];assert d['enumerate']==c['enumerate']and d['allocation']==c['allocation']
 if c['enumerate']=='production':assert d['completedWork']is None and d['attemptedWork']is None;return
 assert d['rowsNeverUpdated']==0 and d['validatedMenus']>=d['numericRows']
 w=d['completedWork'];assert w['calls']==w['terminals']+w['sampledDecisions']+w['enumeratedNodes']
 assert w['calls']==d['updates']+w['sampledDecisions']+w['enumeratedActions']
 if c['enumerate']=='none':assert w['enumeratedNodes']==w['enumeratedActions']==0
 else:assert w['enumeratedNodes']<=d['updates']and d['maximumEpisodeWork']['enumeratedNodes']<=1
 assert d['maximumEpisodeWork']['calls']<=d['workBound']['configuredVisitCap']+1
 assert d['maximumEpisodeWork']['maximumDepth']<=d['workBound']['configuredDepthCap']+1
 for k,v in w.items():assert d['attemptedWork'][k]>=v

def analyze(out,partial=False):
 protocol=ROOT/'matrix-v1';m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');manifest_sha=sha(protocol/'manifest.json')
 assert manifest_sha=='37846cc09872ba79337f2084bc6d9ee0a8897cf733c3613bbdba1fba939c89a9'
 assert not out.exists();out.mkdir(parents=True);records={};jobs=[];pending=[]
 for phase in m['phaseOrder']:
  folder=ROOT/(phase+'-results-v1')
  if not(folder/'receipt.json').exists():assert partial,'Missing phase '+phase;pending.append(phase);continue
  report=read(folder/'artifacts/report.json');assert report['manifestSha256']==manifest_sha and report['phase']==phase
  assert len(report['jobs'])==m['phases'][phase]['jobs']and len(report['results'])==m['phases'][phase]['outputs']
  assert read(folder/'receipt.json')['exitCode']==(0 if all(r['status']=='evaluated'for r in report['results'])and all(j['childExitCode']==0 for j in report['jobs'])else 1)
  jobs.extend(report['jobs'])
  for r in report['results']:key=(r['slot'],r['output']);assert key not in records;records[key]=r
 results=[];resources=[];total=collections.Counter();finite_counts={}
 for slot,c in enumerate(cases):
  pair=[]
  for output in ['average','current']:
   if(slot,output)not in records:assert partial;continue
   r=records[(slot,output)];assert all(c[k]==r[k]for k in ['id','family','cohort','phase','allocation','representation','enumerate','rootMode','seed','budgetKind']);assert r['grade']is None
   if r['status']!='evaluated':resources.append({k:r.get(k)for k in ['slot','output','id','family','cohort','phase','allocation','representation','enumerate','rootMode','budgetKind','status','childExitCode','error','timeout']});continue
   pair.append(r);assert r['manifestSha256']==manifest_sha and r['weightsFrozenDuringEvaluation'];work_checks(r,c)
   position=c['position'];players=len(position['stacks']);family=m['families'][c['family']];directory=ROOT/(c['phase']+'-results-v1')/'artifacts'/f'slot-{slot:03d}'
   assert sha(directory/'trainer-state.json.gz')==r['checkpointSha256']
   ri=read(directory/'root-index.json');assert sha(directory/'root-index.json')==r['rootIndexStateSha256'];assert ri['rootMode']==r['rootMode']==c['rootMode']==r['diagnostics']['rootMode'];assert ri['rootIndex']==r['diagnostics']['rootIndex']
   if c['enumerate']!='production':
    assert ri['attemptedWorlds']==r['diagnostics']['updates']+ri['rejectedWorlds']+ri['abortedWorlds'];assert ri['rootIndex']['calls']==ri['attemptedWorlds']-ri['abortedWorlds'];assert ri['rootIndex']['mode']==c['rootMode']
    if c['rootMode']=='cycle':assert ri['rootIndex']['words']==0
   if c['allocation']=='deferred':assert sha(directory/'menu-state.json.gz')==r['menuStateSha256']
   span=sum(position['stacks'])if position['objective']=='chip-ev'else position['payouts'][0];depth=sum(position['stacks'])+5*players
   sensitivity=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);assert r['payoffSpan']==span
   attacks=[];extra={};pot=next(s['rootPot']for s in m['sampling']if s['id']==c['id'])
   scale=pot if position['objective']=='chip-ev'else sum(position['payouts']);assert r['scale']==scale
   if c['evaluationKind']=='finite':
    ev=read(directory/output/'finite-evaluation.json');assert ev==r['evaluation']and ev['rootPot']==pot
    if c['id']not in finite_counts:finite_counts[c['id']]=world_count(c['fixture'])
    assert ev['worlds']==finite_counts[c['id']][0]and ev['nodes']>0
    assert len(ev['value'])==len(ev['bestResponse'])==len(ev['gains'])==players
    assert abs(sum(ev['value']))<1e-6
    for p in range(players):
     value=ev['value'][p];best=ev['bestResponse'][p];gain=best-value
     assert all(math.isfinite(v)for v in [value,best,gain])and abs(gain-ev['gains'][p])<1e-8 and -1e-8<=gain<=span+1e-6
     lower=max(-span,gain-sensitivity);upper=min(span,gain+sensitivity)
     attacks.append({'player':p,'deviation':'complete-finite-best-response','mean':gain,'lowerWithSensitivity':lower,'upperWithSensitivity':upper,'pointPercent':100*gain/scale,'lowerPercent':100*lower/scale,'upperPercent':100*upper/scale,'failureDemonstrated':lower>m['gateFraction']*scale});total[c['family']]+=1
    extra={'finiteEvaluation':ev,'finitePrivateWorldsIndependentlyCounted':finite_counts[c['id']][0],'restrictedNumericalGateMet':all(a['upperWithSensitivity']<=m['gateFraction']*scale for a in attacks),'finiteBoundary':'Gain arithmetic, private-world count and scale rechecked here. Best responses come from the independent frozen TS oracle, not a second Python BR implementation. Numerical allowance is not a formal interval-arithmetic certificate; product grade remains null.','rawSha256':sha(directory/output/'finite-evaluation.json')}
   else:
    assert root_pot(position)==pot;n=c['samples'];names=['fold','passive','min-raise','max-raise']
    if c['id']in ['broad-preflop-9way-100bb-icm','fresh-four-flop-40bb-chip-ev']:names+=['historical-response-189201','historical-response-189203']
    assert r['deviations']==names;stride=1+len(names);rawfile=directory/output/'held-out-payoffs.f64';values=[v[0]for v in struct.iter_unpack('<d',rawfile.read_bytes())]
    assert len(values)==n*players*stride and all(math.isfinite(v)for v in values)
    assert r['trialConservationChecks']==n*players*len(names)and r['maximumEvaluationDepth']<=m['limits']['evaluationSteps']
    for i in range(n):assert abs(sum(values[(i*players+p)*stride]for p in range(players)))<1e-6
    assert len(r['comparisons'])==players*len(names)
    for p in range(players):
     base=[values[(i*players+p)*stride]for i in range(n)];assert max(base)-min(base)<=span+1e-6
     assert math.isclose(statistics.fmean(base),r['baselineValues'][p]['mean'],abs_tol=1e-8,rel_tol=1e-11)
     for d,name in enumerate(names):
      gains=[values[(i*players+p)*stride+d+1]-base[i]for i in range(n)];assert all(abs(g)<=span+1e-6 for g in gains)
      mean=statistics.fmean(gains);variance=statistics.variance(gains);log=math.log(2/family['perBoundDelta']);radius=math.sqrt(2*variance*log/n)+14*span*log/(3*(n-1))
      js=[a for a in r['comparisons']if a['player']==p and a['deviation']==name];assert len(js)==1
      for k,v,tol in [('mean',mean,1e-8),('sampleVariance',variance,1e-5),('radius',radius,1e-7)]:assert math.isclose(v,js[0][k],abs_tol=tol,rel_tol=1e-10),(slot,output,p,name,k)
      lower=max(-span,mean-radius-sensitivity);upper=min(span,mean+radius+sensitivity)
      attacks.append({'player':p,'deviation':name,'mean':mean,'sampleVariance':variance,'nominalRadius':radius,'lowerWithSensitivity':lower,'upperWithSensitivity':upper,'pointPercent':100*mean/scale,'lowerPercent':100*lower/scale,'upperPercent':100*upper/scale,'failureDemonstrated':lower>m['gateFraction']*scale});total[c['family']]+=1
    extra={'rawSha256':sha(rawfile),'onPolicyCoverage':r['onPolicyCoverage'],'nonrootCoverage':coverage([r['continuationCoverage']]),'futureStreetCoverage':coverage([v for k,v in r['onPolicyCoverage'].items()if int(k)>len(position['board'])]),'maximumEvaluationDepth':r['maximumEvaluationDepth'],'restrictedNumericalGateMet':False}
   result={k:r[k]for k in ['slot','output','id','family','cohort','phase','allocation','representation','enumerate','rootMode','seed','budgetKind','computeMs','diagnostics','checkpointFingerprint','checkpointSha256','menuFingerprint','menuStateSha256','rootIndexStateSha256','maximumObservedTrainingHeap','heapMonitorSamples','trainingMemorySnapshot','coverageBasis','evaluationMs']}
   result.update(status='failure-demonstrated'if any(a['failureDemonstrated']for a in attacks)else'unresolved',grade=None,scale=scale,rootPot=pot,payoffSpan=span,evaluationKind=c['evaluationKind'],worst=max(attacks,key=lambda a:a['lowerWithSensitivity']),attacks=attacks,numericalSensitivityAllowance=sensitivity,looseGlobalDecisionBound=depth,**extra);results.append(result)
  if len(pair)==2:
   for k in ['checkpointFingerprint','checkpointSha256','menuFingerprint','menuStateSha256','rootIndexStateSha256','rootMode','computeMs','diagnostics','trainingMemorySnapshot']:assert pair[0][k]==pair[1][k],(slot,k)
 families={}
 for name,f in m['families'].items():
  rows=[r for r in results if r['family']==name];rr=[r for r in resources if r['family']==name]
  if not partial:assert len(rows)+len(rr)==f['profiles']
  families[name]={**f,'measuredProfiles':len(rows),'measuredComparisons':total[name],'failureDemonstratedProfiles':sum(r['status']=='failure-demonstrated'for r in rows),'unresolvedProfiles':sum(r['status']=='unresolved'for r in rows),'restrictedNumericalGateMetProfiles':sum(r['restrictedNumericalGateMet']for r in rows),'resourceOrExecutionProfiles':len(rr)}
 if not partial:assert len(records)==280 and len(jobs)==140
 report={'status':'partial','plannedTrainingJobs':140,'completedDriverJobs':len(jobs),'plannedProfiles':280,'measuredProfiles':len(results),'families':families,'pendingPhases':pending,'results':results,'resourceOrExecutionRows':resources,'jobs':jobs,'manifestSha256':manifest_sha,'productionChanged':False,'prototypeAdopted':False,'boundary':'One preallocated nominal sampled family across all broad seed/method/reader comparisons, no absent-attack passes. Finite numerical gate flag is restricted arithmetic evidence, not a formal machine interval certificate or broad grade. Python audits sampled raw payoffs and finite gain/count/scale arithmetic; finite best response is the independent frozen oracle. Coverage/work/output pairs remain descriptive; no exact GTO or repeated-re-solving certificate.'}
 (out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({k:report[k]for k in ['plannedProfiles','measuredProfiles','families','pendingPhases','resourceOrExecutionRows']}))

if __name__=='__main__':analyze(Path(sys.argv[1]),'--partial'in sys.argv[2:])

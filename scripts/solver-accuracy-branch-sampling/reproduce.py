"""Fast, source-bound replay of the actual exposed poker failure."""
from pathlib import Path
import hashlib,json,math,statistics,struct,sys
out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
root=Path('output/solver-accuracy-deferred-allocation');read=lambda p:json.loads(p.read_text(encoding='utf8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(root/'progress-receipt-v1.json')=='5e760b1c5064a9f239a94def072330bf1ee8b8f8ba60c391123f953f69c4f4de'
analysis=read(root/'analysis-v1/report.json');r=next(r for r in analysis['results']if r['id']=='fresh-four-flop-40bb-chip-ev'and r['allocation']=='deferred'and r['representation']=='context'and r['output']=='current'and r['budgetKind']=='offline-sixty-seconds')
c=read(root/'matrix-v1/cases.json')[r['slot']];p=root/(c['phase']+'-results-v1')/'artifacts'/f"slot-{r['slot']:03d}"/'current/held-out-payoffs.f64'
assert sha(p)==r['rawSha256'];n=c['samples'];players=len(c['position']['stacks']);width=7
raw=[v[0]for v in struct.iter_unpack('<d',p.read_bytes())];assert len(raw)==n*players*width
worst=r['worst'];target=worst['player'];deviation=['fold','passive','min-raise','max-raise','historical-response-189201','historical-response-189203'].index(worst['deviation'])
g=[raw[(i*players+target)*width+deviation+1]-raw[(i*players+target)*width]for i in range(n)]
mean=statistics.fmean(g);variance=statistics.variance(g);log=math.log(2/analysis['families'][c['family']]['perBoundDelta']);radius=math.sqrt(2*variance*log/n)+14*r['payoffSpan']*log/(3*(n-1));lower=max(-r['payoffSpan'],mean-radius-r['numericalSensitivityAllowance'])
assert math.isclose(lower,worst['lowerWithSensitivity'],rel_tol=1e-11,abs_tol=1e-8)
report={'id':r['id'],'target':target,'deviation':worst['deviation'],'samples':n,'rawSha256':sha(p),'mean':mean,'lowerWithSensitivity':lower,'lowerPercentPot':100*lower/r['scale'],'gatePercentPot':1,'failureDemonstrated':lower>.01*r['scale'],'boundary':'Actual fixed parent policy and original-game held-out payoffs, not new training, clairvoyant response, best-response upper bound or a general Nash certificate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps(report));sys.exit(1 if report['failureDemonstrated']else 0)

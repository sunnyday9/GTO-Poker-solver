from pathlib import Path
import hashlib,json,math,statistics,struct
root=Path('output/solver-accuracy-variance-baselines');read=lambda p:json.loads(p.read_text(encoding='utf8'))
manifest=root/'quality-v1/manifest.json';assert hashlib.sha256(manifest.read_bytes()).hexdigest()=='42fe8c49493676884dc6d71e9b189946c5e2150059bb385d35e60b2efd01b0df'
m=read(manifest);cases=read(root/'quality-v1/cases.json');matches=[(i,c)for i,c in enumerate(cases)if c['id']=='broad-preflop-6way-20bb-chip-ev'and c['method']=='reference-v9'and c['budgetKind']=='cold-five-seconds'];assert len(matches)==1
slot,c=matches[0];r=read(root/f'quality-development-results-v1/artifacts/slot-{slot:03d}/result.json');raw=[v[0]for v in struct.iter_unpack('<d',(root/f'quality-development-results-v1/artifacts/slot-{slot:03d}/held-out-payoffs.f64').read_bytes())];n=c['samples'];players=6;span=sum(c['position']['stacks']);scale=210;delta=m['families']['development']['perBoundDelta'];allowance=2*(span+5*players)*span*(1e-8+4*30*30*2**-52+29/2**53);bounds=[]
for p in range(players):
 for d in range(4):
  v=[raw[(i*players+p)*5+d+1]-raw[(i*players+p)*5]for i in range(n)];l=math.log(2/delta);radius=math.sqrt(2*statistics.variance(v)*l/n)+14*span*l/(3*(n-1));bounds.append(statistics.fmean(v)-radius-allowance)
lower=max(bounds);print(json.dumps({'slot':slot,'lowerPercent':lower/scale*100,'gatePercent':1,'sourceBoundFrozenReference':True,'symptom':'broad accuracy failure remains','status':'reproduced'if lower>.01*scale else'changed'}));raise SystemExit(1 if lower>.01*scale else 0)

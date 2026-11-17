from pathlib import Path
import hashlib,json,math,sys
from analyze import world_count
root=Path('output/solver-accuracy-root-index');out=Path(sys.argv[1]);assert not out.exists();out.mkdir(parents=True)
read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=read(root/'matrix-v1/manifest.json');cases=read(root/'matrix-v1/cases.json');r=read(root/'recovery-command-v1/artifacts/report.json');repair=root/'reference-repair-protocol-v1/manifest.json';rm=read(repair)
assert r['planned']==r['measured']==16 and len(r['records'])==16 and r['trainingUpdates']==0 and r['primaryErrorsRetained']
assert sha(repair)=='2b87d51aa8cab4e87eeca8ed4f7ecbc7db2087c3a5607d94165b4c1995e93fa2'==r['repairManifestSha256']
seen=set();rows=[]
for v in r['records']:
 key=(v['slot'],v['output']);assert key not in seen;seen.add(key);c=cases[v['slot']];assert c['id']=='fresh-root65-three-river-chip-ev' and v['status']=='supplemental-evaluated' and v['grade']is None and v['zeroTrainingUpdates']and v['uncachedCompleteFiniteReplayPassed'];assert v['repairManifestSha256']==sha(repair)
 phase=root/(c['phase']+'-results-v1')/'artifacts/report.json';assert sha(phase)==v['primaryPhaseReportSha256'];old=next(x for x in read(phase)['results']if(x['slot'],x['output'])==key);assert old['status']=='evaluation-failure' and old['error']=='Error: Invalid ICM inputs.';directory=phase.parent/f"slot-{v['slot']:03d}"
 assert sha(directory/'trainer-state.json.gz')==old['checkpointSha256']==v['checkpointSha256'] and old['checkpointFingerprint']==v['checkpointFingerprint']
 assert sha(directory/'menu-state.json.gz')==old['menuStateSha256'];assert sha(directory/'root-index.json')==old['rootIndexStateSha256']
 ev=v['evaluation'];worlds,mass=world_count(c['fixture']);assert worlds==ev['worlds']==65 and ev['nodes']>0 and abs(sum(ev['value']))<1e-6
 span=sum(c['position']['stacks']);depth=span+5*len(c['position']['stacks']);allowance=2*depth*span*(1e-8+4*30*30*2**-52+29/2**53);scale=ev['rootPot'];assert scale==6;gains=[]
 for p,(base,best,gain)in enumerate(zip(ev['value'],ev['bestResponse'],ev['gains'])):
  assert all(math.isfinite(x)for x in [base,best,gain]) and abs(best-base-gain)<1e-8 and -1e-8<=gain<=span+1e-6
  gains.append({'player':p,'mean':gain,'lowerWithSensitivity':max(-span,gain-allowance),'upperWithSensitivity':min(span,gain+allowance),'pointPercent':100*gain/scale,'lowerPercent':100*max(-span,gain-allowance)/scale,'upperPercent':100*min(span,gain+allowance)/scale})
 failed=any(g['lowerWithSensitivity']>m['gateFraction']*scale for g in gains);gate=all(g['upperWithSensitivity']<=m['gateFraction']*scale for g in gains)
 rows.append({k:v[k]for k in ['slot','output','id','seed','rootMode','representation','checkpointSha256','primaryStatus','primaryError']}|{'status':'failure-demonstrated'if failed else'unresolved','grade':None,'restrictedNumericalGateMet':gate,'gains':gains,'worlds':worlds,'independentPriorProductMass':mass,'numericalSensitivityAllowance':allowance,'rootPot':scale})
assert len(seen)==16 and set(s for s,_ in seen)==set(rm['slots'])
report={'status':'partial','primaryEvaluationErrorsRetained':16,'supplementalProfiles':16,'failureDemonstratedProfiles':sum(v['status']=='failure-demonstrated'for v in rows),'unresolvedProfiles':sum(v['status']=='unresolved'for v in rows),'restrictedNumericalGateMetProfiles':sum(v['restrictedNumericalGateMet']for v in rows),'records':rows,'boundary':'All8predeclared chip-EV fixture slots recovered from original frozen checkpoints, no retraining or selected favorable reruns. Primary errors stay in primary denominator; supplemental profiles are explicitly separate. Arithmetic and private-world count independently checked, finite BR comes from repaired independent TS oracle; no formal interval or broad quality certificate.'}
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8');print(json.dumps({k:v for k,v in report.items()if k!='records'}))

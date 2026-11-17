from pathlib import Path
import hashlib,json,shutil
root=Path('output/solver-accuracy-deferred-allocation/control-attacks-v1');assert not root.exists();root.mkdir(parents=True);old=Path('output/solver-accuracy-unilateral-responses');protocol=old/'audit-v1';read=lambda p:json.loads(p.read_text(encoding='utf8'));sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();assert sha(protocol/'manifest.json')=='6416373b2140e82eb87608156cef7bc64cfb2c2ea4ce0ab074d23c6fb28e2315';m=read(protocol/'manifest.json');cases=read(protocol/'cases.json');inputs={};groups=[]
def copy(src,name):
 dst=root/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);assert sha(dst)==sha(src);inputs[name]=sha(dst)
for base in m['bases']:
 members=[(i,c)for i,c in enumerate(cases)if c['id']==base['id']];assert len(members)==2*base['players'];first=members[0][1];directory=base['baseDirectory']
 for name in ['result.json','context-checkpoint.json.gz']:copy(protocol/directory/name,directory+'/'+name)
 responses=[]
 for slot,c in members:
  origin=old/(c['phase']+'-results-v1')/'artifacts'/f'slot-{slot:03d}';r=read(origin/'result.json');assert r['status']=='evaluated'and r['baselineFingerprint']==base['fingerprint'];checkpoint=f'attack-{slot:03d}/response-checkpoint.json.gz';copy(origin/'response-checkpoint.json.gz',checkpoint);copy(origin/'result.json',f'attack-{slot:03d}/result.json');responses.append({'target':c['target'],'seed':c['seed'],'checkpointFile':checkpoint,'responseFingerprint':r['responseFingerprint'],'originalSlot':slot})
 groups.append({'id':base['id'],'referenceCase':first['referenceCase'],'baseDirectory':directory,'baselineFingerprint':base['fingerprint'],'responses':responses})
(root/'attacks.json').write_text(json.dumps(groups),encoding='utf8');inputs['attacks.json']=sha(root/'attacks.json');(root/'manifest.json').write_text(json.dumps({'inputs':inputs,'sourceProtocolSha256':sha(protocol/'manifest.json'),'groups':2,'responses':26,'boundary':'All sealed historical responses copied without training or outcome-based selection. Exposed fixed regressions, not newly optimized responses to future candidates.'},indent=2)+'\n',encoding='utf8');print(json.dumps({'groups':2,'responses':26,'copiedFiles':len(inputs)}))

from pathlib import Path
import copy,datetime,hashlib,json,shutil
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
out=Path('output/solver-accuracy-continuations/selector-expanded-protocol-v1');assert not out.exists();out.mkdir(parents=True)
base=Path('output/solver-accuracy-continuations/selector-protocol-v1');old=json.loads((base/'manifest.json').read_text());fixtures=json.loads((base/'fixtures.json').read_text());fresh=[]
folded=copy.deepcopy(fixtures[2]);folded.update(id='selector-fresh-folded-3configured-2active-icm',prefix=['fold']);fresh.append(folded)
for objective in ['chip-ev','icm']:
 f=copy.deepcopy(fixtures[1 if objective=='chip-ev' else 2]);f.update(id='selector-fresh-short-allin-sidepot-3way-'+objective,stacks=[4,4,3],prefix=['r:3','call','call']);fresh.append(f)
(out/'fixtures.json').write_text(json.dumps(fixtures+fresh,indent=2)+'\n');paths=[p for p in Path('src').rglob('*') if p.is_file()]+[p for p in Path('scripts/solver-accuracy-continuations').glob('*') if p.suffix in ['.ts','.py']]+[Path(p) for p in old['sourceHashes'] if not p.startswith(('src/','scripts/solver-accuracy-continuations/'))];records={}
for p in paths:
 dst=out/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst);records[p.as_posix()]=sha(dst)
m={**old,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHashes':records,'fixturesSha256':sha(out/'fixtures.json'),'previousManifestSha256':sha(base/'manifest.json'),'freshRepresentationCases':[f['id'] for f in fresh],'boundary':'Expanded finite representation controls: retain3exposed fixtures and freeze3new folded/all-in/genuine-sidepot cases before outcomes. Full original-game BR equivalence and independent chip/ICM utility scope only; not broad strategy acceptance or a validated blueprint.'}
(out/'manifest.json').write_text(json.dumps(m,indent=2)+'\n');print(json.dumps({'protocol':str(out),'sha256':sha(out/'manifest.json'),'freshCases':m['freshRepresentationCases']}))

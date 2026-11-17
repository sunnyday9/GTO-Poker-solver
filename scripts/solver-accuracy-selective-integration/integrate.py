from pathlib import Path
import datetime,hashlib,json,shutil,sys
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
parent=Path('output/solver-accuracy-adaptive-sampling/progress-receipt-v1.json');r=json.loads(parent.read_text());root=Path('output/solver-accuracy-selective-integration');pre=root/'prechange-v7-v1';resume='--resume-encoding' in sys.argv
if resume:
 assert pre.exists()
 for name,h in r['sourceHashes'].items():
  assert sha(pre/'source'/name)==h
  if name!='src/solver/general-solver.ts':assert sha(Path(name))==h
else:
 assert not pre.exists()
 for name,h in r['sourceHashes'].items():assert sha(Path(name))==h,'Parent source drift '+name
 for name,h in r['sourceHashes'].items():
  p=Path(name);dst=pre/'source'/p;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dst)
 (pre/'manifest.json').write_text(json.dumps({'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'parentReceiptSha256':sha(parent),'sourceHashes':r['sourceHashes']},indent=2)+'\n')
candidate=Path('scripts/solver-accuracy-adaptive-sampling/selective.ts').read_text().replace("../../src/",'../')
candidate=candidate.replace("from '../solver/","from './").replace("from './forecast'","from './action-work'").replace("isolated-selective-general-v1","general-range-dcfr-v8").replace('export class SelectiveSolver','export class GeneralSolver')
assert 'SelectiveSolver' not in candidate and '../../src' not in candidate
if resume:assert Path('src/solver/general-solver.ts').read_text()==candidate
else:Path('src/solver/general-solver.ts').write_text(candidate)
forecast=Path('src/solver/action-work.ts');forecastText=Path('scripts/solver-accuracy-adaptive-sampling/forecast.ts').read_text().replace("../../src/solver/game","./game")
if resume:assert forecast.read_text()==forecastText
else:assert not forecast.exists();forecast.write_text(forecastText)
p=Path('src/practice/shared-policy.ts');p.write_text(p.read_text().replace('shared-general-profile-v7','shared-general-profile-v8'))
p=Path('src/practice/session.ts');s=p.read_text();s=s.replace("|'general-range-dcfr-v7';","|'general-range-dcfr-v7'|'general-range-dcfr-v8';").replace("|'shared-general-profile-v7';","|'shared-general-profile-v7'|'shared-general-profile-v8';").replace("traversal?:'external-action-sampling'","traversal?:'adaptive-action-sampling'|'external-action-sampling'")
old="return r.engine==='general-range-dcfr-v7'&&r.revision==='shared-general-profile-v7'&&"
assert old in s;s=s.replace(old,"if(r.engine==='general-range-dcfr-v7')return r.revision==='shared-general-profile-v7'&&")
line=next(x for x in s.splitlines() if "if(r.engine==='general-range-dcfr-v7')" in x);new=line.replace("if(r.engine==='general-range-dcfr-v7')return", "return r.engine==='general-range-dcfr-v8'&&").replace('shared-general-profile-v7','shared-general-profile-v8').replace("['full-action-chance-sampling'","['adaptive-action-sampling','full-action-chance-sampling'")
s=s.replace(line,line+'\n'+new);p.write_text(s)
p=Path('src/ui/GeneralSolverWorkspace.tsx');s=p.read_text();needle="diagnostics.traversal==='external-action-sampling'?";assert needle in s;s=s.replace(needle,"diagnostics.traversal==='adaptive-action-sampling'?t('Selective updater action traversal','按更新方选择行动遍历方式'):"+needle);p.write_text(s)
p=Path('tests/general-solver.test.ts');s=p.read_text().replace("toBe('general-range-dcfr-v7')","toBe('general-range-dcfr-v8')").replace("{engine:'general-range-dcfr-v7',revision:'shared-general-profile-v7',supplied:true}","{engine:'general-range-dcfr-v8',revision:'shared-general-profile-v8',supplied:true}")
needle='  const v6=structuredClone(session)';assert needle in s
new="  const v7=structuredClone(session),v7record=current(v7).moves[0].policy!;v7record.engine='general-range-dcfr-v7';v7record.revision='shared-general-profile-v7';\n  expect(current(restore(JSON.stringify(v7))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v7',revision:'shared-general-profile-v7',supplied:true});\n  v7record.solver!.traversal='adaptive-action-sampling';expect(()=>restore(JSON.stringify(v7))).toThrow('metadata');\n"
s=s.replace(needle,new+needle);p.write_text(s)
p=Path('tests/practice-comparison.test.ts');p.write_text(p.read_text().replace('shared-general-profile-v7','shared-general-profile-v8'))
print(json.dumps({'archivedSources':len(r['sourceHashes']),'engine':'general-range-dcfr-v8','practice':'shared-general-profile-v8','prototypeSourceSha256':sha(Path('scripts/solver-accuracy-adaptive-sampling/selective.ts'))}))

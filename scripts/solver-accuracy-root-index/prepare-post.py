"""Derive new postprocessing helpers; never change frozen training sources."""
from pathlib import Path
import hashlib,json
base=Path('scripts/solver-accuracy-root-index');parent=json.loads(Path('output/solver-accuracy-branch-sampling/progress-receipt-v1.json').read_text(encoding='utf8'))
for name in ['analyze.py','replay.ts','replay-driver.py']:
 p=Path('scripts/solver-accuracy-branch-sampling')/name;assert hashlib.sha256(p.read_bytes()).hexdigest()==parent['sourceHashes'][p.as_posix()]
 d=base/name;assert not d.exists();s=p.read_text(encoding='utf8')
 s=s.replace('solver-accuracy-branch-sampling','solver-accuracy-root-index')
 if name=='analyze.py':
  s=s.replace('fcb65fd10a5c18149c892ce6941daeb03067f71118638ad6bb975d5ca6fd53a2','37846cc09872ba79337f2084bc6d9ee0a8897cf733c3613bbdba1fba939c89a9')
  s=s.replace("'enumerate','seed'","'enumerate','rootMode','seed'").replace("'enumerate','budgetKind'","'enumerate','rootMode','budgetKind'")
  s=s.replace('len(records)==156 and len(jobs)==78','len(records)==280 and len(jobs)==140').replace("'plannedTrainingJobs':78","'plannedTrainingJobs':140").replace("'plannedProfiles':156","'plannedProfiles':280")
  needle="   assert sha(directory/'trainer-state.json.gz')==r['checkpointSha256']"
  assert needle in s
  s=s.replace(needle,needle+"\n   ri=read(directory/'root-index.json');assert sha(directory/'root-index.json')==r['rootIndexStateSha256'];assert ri['rootMode']==r['rootMode']==c['rootMode']==r['diagnostics']['rootMode'];assert ri['rootIndex']==r['diagnostics']['rootIndex']\n   if c['enumerate']!='production':\n    assert ri['attemptedWorlds']==r['diagnostics']['updates']+ri['rejectedWorlds']+ri['abortedWorlds'];assert ri['rootIndex']['calls']==ri['attemptedWorlds']-ri['abortedWorlds'];assert ri['rootIndex']['mode']==c['rootMode']\n    if c['rootMode']=='cycle':assert ri['rootIndex']['words']==0")
  s=s.replace("'menuStateSha256','maximumObservedTrainingHeap'","'menuStateSha256','rootIndexStateSha256','maximumObservedTrainingHeap'")
  s=s.replace("'menuStateSha256','computeMs'","'menuStateSha256','rootIndexStateSha256','rootMode','computeMs'")
  s=s.replace('Separate nominal sampled families','One preallocated nominal sampled family across all broad seed/method/reader comparisons')
 elif name=='replay.ts':
  s=s.replace("from './finite'","from '../solver-accuracy-branch-sampling/finite'")
  s=s.replace('c.representation,c.enumerate)','c.representation,c.enumerate,c.rootMode)')
  s=s.replace('enumerate:c.enumerate,representation:', 'enumerate:c.enumerate,rootMode:c.rootMode,representation:')
  needle=" p.trainer.restore(JSON.parse(gunzipSync(readFileSync(checkpoint)).toString()));"
  assert needle in s;s=s.replace(needle," for(const r of measured)assert.equal(sha(join(directory,'root-index.json')),r.rootIndexStateSha256);\n"+needle)
 d.write_text(s,encoding='utf8')

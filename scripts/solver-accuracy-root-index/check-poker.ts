import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {deferredCheckpoint} from '../solver-accuracy-deferred-allocation/operator';
import {TrainingProfile as Parent} from '../solver-accuracy-branch-sampling/profile';
import {allCases} from '../solver-accuracy-branch-sampling/cases';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {TrainingProfile} from './profile';
import {strategyFingerprint,menuFingerprint,writeState} from './state-io';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:any[]=[];
for(const c of allCases())for(const representation of ['exact','context']as const){
 const compiled=compileGeneralPosition(c.position);
 for(const enumerate of ['none','first']as const){
  const a=new TrainingProfile(compiled,194401,performance.now()+120000,128,representation,enumerate,'cycle'),b=new Parent(compiled,194401,performance.now()+120000,128,representation,enumerate);
  for(let i=0;i<128;i++){assert.equal(a.step(),b.step());assert.deepEqual(deferredCheckpoint(a.trainer,a.menus),deferredCheckpoint(b.trainer,b.menus));assert.equal(Reflect.get(a.base,'rng').state,Reflect.get(b.base,'rng').state);}
  assert.equal(a.trainer.episodes,128);assert.equal(a.rootIndex.words,0);checks.push({id:c.id,representation,enumerate,kind:'cycleBaselineEqual',updates:128});
 }
 const none=new TrainingProfile(compiled,194403,performance.now()+120000,128,representation,'none','uniform'),first=new TrainingProfile(compiled,194403,performance.now()+120000,128,representation,'first','uniform');
 while(none.step()){}while(first.step()){}for(const p of [none,first]){assert.equal(p.trainer.episodes,128);assert.equal(p.attempts,p.trainer.episodes+p.rejectedWorlds);assert.equal(p.rootIndex.calls,p.attempts);p.freeze();const before=strategyFingerprint(p),menu=menuFingerprint(p),root=p.rootIndex.snapshot(),checkpoint=p.checkpoint(),copy=new TrainingProfile(compiled,194403,performance.now()+120000,128,representation,p.enumerate,'uniform');copy.restore(checkpoint);assert.equal(copy.step(),false);assert.deepEqual(copy.rootIndex.diagnostics(),p.rootIndex.diagnostics());assert.equal(strategyFingerprint(copy),before);assert.equal(menuFingerprint(copy),menu);const wrong=new TrainingProfile(compiled,194403,performance.now()+120000,128,representation,p.enumerate,'cycle');assert.throws(()=>wrong.restore(checkpoint),/Incompatible/);
  const known=compiled.model.board.map(card),own=compiled.priors[compiled.model.actor][0].cards,used=new Set([...known,...own]),deck=Array.from({length:52},(_,i)=>i).filter(v=>!used.has(v)),holes=compiled.priors.map((_,player)=>player===compiled.model.actor?[...own]:[]);let at=0;for(let player=0;player<holes.length;player++)if(player!==compiled.model.actor){holes[player]=deck.slice(at,at+2);at+=2;}const board=[...known,...deck.slice(at,at+5-known.length)],changed=holes.map(h=>[...h]),others=holes.map((_,i)=>i).filter(i=>i!==compiled.model.actor);others.forEach((p,i)=>changed[p]=[...holes[others[(i+1)%others.length]]]);const changedBoard=[...board];if(known.length<5)changedBoard[known.length]=deck[at+5-known.length];const sa=new HoldemState(compiled.model.config,new Deal(holes,board,false),compiled.model.data),sb=new HoldemState(compiled.model.config,new Deal(changed,changedBoard,false),compiled.model.data),oa=publicObservation(sa,sa.actions()),ob=publicObservation(sb,sb.actions());assert.deepEqual(oa,ob);
  for(const output of ['average','current']as const){assert.deepEqual(p.reader(output).policyAtPublic!(oa),p.reader(output).policyAtPublic!(ob));assert.deepEqual(p.reader(output).policyAtPublic!(oa),copy.reader(output).policyAtPublic!(oa));}assert.equal(p.step(),false);assert.deepEqual(p.rootIndex.snapshot(),root);assert.equal(strategyFingerprint(p),before);assert.equal(menuFingerprint(p),menu);
  if(c.id==='fresh-six-flop-weighted-short-icm'&&representation==='exact'&&p.enumerate==='first'){const d=join(out,'sample-state');mkdirSync(d);await writeState(p,d);}
 }
 assert.deepEqual(none.rootIndex.diagnostics(),first.rootIndex.diagnostics());assert.equal(Reflect.get(none.base,'rng').state,Reflect.get(first.base,'rng').state);checks.push({id:c.id,representation,kind:'uniformQualification',updatesPerMode:128,hiddenInformationInvariant:true,lookupRestoresFrozen:true,worldAndRootStreamsEqualAcrossActionModes:true});
}
assert.equal(checks.length,72);writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Fixed-work mechanical qualification on all twelve inherited roots. No gains or strategy-quality measurements inspected. Cyclic results match sealed baseline until configured work; random-index world draws are separate from traversal. Snapshots are frozen lookup-only.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length}));

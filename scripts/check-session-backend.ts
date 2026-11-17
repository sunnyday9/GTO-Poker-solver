/** Local integration check. Uses fictional histories only; requires npm run start. */
import assert from 'node:assert/strict';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { compileDecisions } from '../src/analysis/session-model';
import type { SessionJob } from '../src/server/session-job';
import { handIdentity } from '../src/analysis/hand-analysis';
const origin=process.env.RIVERLAB_CHECK_ORIGIN||'http://127.0.0.1:4173';
const hands=parseText(DEMO_TEXT,'demo.txt','',true).hands;
const post=async(hand:typeof hands[number],settings:object,retry=false)=>{const r=await fetch(`${origin}/api/session-jobs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hand,settings,retry})});assert.equal(r.status,200);return await r.json() as SessionJob;};
const settings={passes:1,evaluationSamples:2,secondsPerDecision:2,raiseCap:1};
const jobs=[];
for(const hand of hands)jobs.push(await post(hand,settings));
const deadline=Date.now()+300_000;
while(jobs.some(j=>['queued','running'].includes(j.state))){
  assert.ok(Date.now()<deadline,'Demo analysis exceeded integration-check deadline');
  await new Promise(r=>setTimeout(r,1000));
  for(let i=0;i<jobs.length;i++)jobs[i]=await(await fetch(`${origin}/api/session-jobs/${jobs[i].id}`)).json() as SessionJob;
}
let decisions=0,rows=0;
const coverage=[];
for(let i=0;i<hands.length;i++){
  const hand=hands[i],job=jobs[i];assert.equal(job.state,'completed',job.error);
  assert.deepEqual(job.issues,[]);assert.equal(Object.keys(job.results).length,compileDecisions(hand).decisions.length);
  assert.equal((await post(hand,settings)).id,job.id,'Identical imports reuse saved jobs');
  for(const result of Object.values(job.results)){
    decisions++;rows+=result.node.rows.length;
    assert.equal(result.node.player,result.model.actor);assert.equal(result.model.actors[result.node.player],hand.events[result.model.cursor].player);
    assert.equal(result.model.board.length,[0,3,4,5][result.model.data.street]);
    assert.ok(Math.abs(result.node.rows.reduce((s,r)=>s+r.probability,0)-1)<1e-8);
    for(const row of result.node.rows){
      assert.ok(Math.abs(row.actions.reduce((s,a)=>s+a.frequency,0)-1)<1e-8);
      for(const a of row.actions){assert.ok(Number.isFinite(a.ev)&&Number.isFinite(a.frequency)&&a.frequency>=0);if(a.id==='fold')assert.ok(Math.abs(a.ev+result.model.data.committed[result.model.actor])<1e-7,'Folding loses exactly chips already invested, including ante and earlier streets');}
    }
  }
  coverage.push({id:hand.id,decisions:job.totalDecisions,streets:[...new Set(Object.values(job.results).map(r=>r.model.street))]});
}
assert.equal((await fetch(`${origin}/api/health`,{headers:{Origin:'https://example.org'}})).status,403);
assert.equal((await fetch(`${origin}/api/session-jobs`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({hand:hands[0],settings:{passes:-1}})})).status,400);
assert.equal((await fetch(`${origin}/api/session-jobs`,{method:'POST',body:'{}'})).status,415);
// Separate identity so the coverage jobs remain untouched; cancellation retains completed nodes.
let extra=await post(hands[2],{...settings,seed:54321,passes:4});
if(extra.state!=='completed'){
  await fetch(`${origin}/api/session-jobs/${extra.id}`,{method:'DELETE'});
  const stopped=await(await fetch(`${origin}/api/session-jobs/${extra.id}`)).json() as SessionJob;
  assert.equal(stopped.state,'cancelled');extra=await post(hands[2],{...settings,seed:54321,passes:4},true);
  assert.ok(['queued','running','completed'].includes(extra.state));
  while(['queued','running'].includes(extra.state)){assert.ok(Date.now()<deadline);await new Promise(r=>setTimeout(r,1000));extra=await(await fetch(`${origin}/api/session-jobs/${extra.id}`)).json() as SessionJob;}
  assert.equal(extra.state,'completed',extra.error);
}
const disposable={...hands[2],id:'TMLOCALDELETECHECK'};
const purgedA=await post(disposable,{...settings,seed:54322}),purgedB=await post(disposable,{...settings,seed:54323});
const removal=await fetch(`${origin}/api/session-jobs/purge`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({handIdentity:handIdentity(disposable)})});
assert.equal(removal.status,200);assert.equal((await removal.json()).removed,2);
await new Promise(r=>setTimeout(r,500));
for(const id of [purgedA.id,purgedB.id])assert.equal((await fetch(`${origin}/api/session-jobs/${id}`)).status,404,'Deleted jobs cannot be recreated by late child messages');
console.log(JSON.stringify({coverage,decisions,rows,deduplication:true,invalidRequestsRejected:true,cancelResume:true,purge:true},null,2));

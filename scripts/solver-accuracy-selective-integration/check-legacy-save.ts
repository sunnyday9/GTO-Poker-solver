import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import * as old from '../../output/solver-accuracy-selective-integration/prechange-v7-v1/source/src/practice/session';
import {computeSharedPolicy as oldPolicy} from '../../output/solver-accuracy-selective-integration/prechange-v7-v1/source/src/practice/shared-policy';
import {Random as OldRandom} from '../../output/solver-accuracy-selective-integration/prechange-v7-v1/source/src/solver/game';
import {restore,current,actorQuery,act} from '../../src/practice/session';
import {computeSharedPolicy} from '../../src/practice/shared-policy';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite genuine v7 save check');mkdirSync(out,{recursive:true});
let session=old.start({...old.defaults(6),objective:'chip-ev'},new OldRandom(711173),81971);
for(let i=0;i<2;i++){const q=old.actorQuery(session),reply=oldPolicy(q,10000,512);assert.equal(reply.record.engine,'general-range-dcfr-v7');session=old.act(session,reply.action,reply.record,reply.identity,reply.belief);}
const bytes=JSON.stringify(session);writeFileSync(join(out,'authored-v7-save.json'),bytes);const restored=restore(bytes);
assert.deepEqual(restored.stacks,session.stacks);assert.deepEqual(current(restored).moves.map(m=>m.action),old.current(session).moves.map(m=>m.action));assert.deepEqual(current(restored).belief,old.current(session).belief);assert.deepEqual(actorQuery(restored),old.actorQuery(session));assert.ok(current(restored).moves.every(m=>m.policy?.engine==='general-range-dcfr-v7'&&m.policy.supplied));
const q=actorQuery(restored),reply=computeSharedPolicy(q,10000,512);assert.equal(reply.record.engine,'general-range-dcfr-v8');const next=act(restored,reply.action,reply.record,reply.identity,reply.belief),roundtrip=restore(JSON.stringify(next));assert.deepEqual(roundtrip.stacks,next.stacks);assert.deepEqual(current(roundtrip).belief,current(next).belief);assert.equal(current(roundtrip).moves.at(-1)!.policy!.revision,'shared-general-profile-v8');assert.ok(current(roundtrip).moves.slice(0,2).every(m=>m.policy?.engine==='general-range-dcfr-v7'));
const unchanged=['src/solver/outcome-cfr.ts','src/solver/supported-outcome-cfr.ts','src/solver/external-cfr.ts','src/solver/session-solver.ts','src/solver/browser-session.ts','src/analysis/training-checkpoint.ts'].map(name=>{const before=readFileSync(join('output/solver-accuracy-selective-integration/prechange-v7-v1/source',name)),after=readFileSync(name);assert.ok(before.equals(after));return{name,sha256:createHash('sha256').update(after).digest('hex')};});
writeFileSync(join(out,'continued-v8-save.json'),JSON.stringify(next));writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',genuineFrozenV7PolicyMoves:2,continuedV8Moves:1,oldActionsRangesAndStacksPreserved:true,oldRecordsSupplied:true,mixedMethodHistoryRoundtrip:true,unchangedLegacyMethods:unchanged,boundary:'Authored save from frozen v7code, not relabeled metadata; v8continues with fixed512updates. No strategy grade or owner data.'},null,2));

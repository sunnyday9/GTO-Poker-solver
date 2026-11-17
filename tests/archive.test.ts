import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect,vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve,sep } from 'node:path';
import { zipSync,strToU8 } from 'fflate';
import { DEMO_TEXT } from '../src/demo';
import { parseText } from '../src/domain/parser';
import { handIdentity } from '../src/analysis/hand-analysis';
import { compileDecisions,publicDeal } from '../src/analysis/session-model';
import { DEFAULT_SESSION_SETTINGS } from '../src/analysis/session-settings';
import { browserJobId } from '../src/analysis/session-identity';
import { HoldemState } from '../src/solver/holdem';
import { cardText } from '../src/solver/cards';
import { actionDisplay } from '../src/solver/node-strategy';
import { handClassFor } from '../src/domain/range';
import type { SessionJob } from '../src/analysis/session-contract';
import { parseArchive,readArchive,encodeArchive,mergeArchive,extractArchiveJson,MAX_ARCHIVE_BYTES } from '../src/library/archive';
import type { LibraryArchive } from '../src/library/archive';
import { exportLibrary,restoreLibrary,saveImport,saveSessionSnapshot,listSessionSnapshots,loadSessionSnapshot,deleteHand } from '../src/storage';
import { JobManager } from '../src/server/job-manager';

const parsed=parseText(DEMO_TEXT,'demo.txt','demo-source',true),hand=parsed.hands[2];
async function fixture():Promise<LibraryArchive>{
  const now=new Date().toISOString(),settings={...DEFAULT_SESSION_SETTINGS};
  const job:SessionJob={schema:'riverlab.session-job.v1',id:await browserJobId(hand,settings),handId:hand.id,handIdentity:handIdentity(hand),settings,objective:{kind:'chip-ev'},state:'completed',createdAt:now,updatedAt:now,results:{},totalDecisions:compileDecisions(hand).decisions.length,currentCursor:null,progress:'Analysis completed',issues:[]};
  // Structural transport fixture; these frequencies are not a solver-quality benchmark.
  for(const model of compileDecisions(hand).decisions){const state=new HoldemState(model.config,publicDeal(model.actors.length,model.board),model.data),actions=state.actions().map((id,i)=>actionDisplay(state,id,i)),cards=state.deal.holes[model.actor].map(cardText);
    job.results[model.cursor]={schema:'riverlab.session-decision.v1',engine:'outcome-cfr-abstract-v1',model,node:{path:[],player:model.actor,status:'decision',reachProbability:1,pot:state.pot,remaining:[...state.data.remaining],roundBets:[...state.data.roundBets],actions,rows:[{hand:cards.join(''),handClass:handClassFor(cards)!,trained:true,probability:1,actions:actions.map(a=>({id:a.id,frequency:1/actions.length,ev:0}))}]},episodes:1,passes:1,informationSets:1,elapsedMs:1,samplesPerAction:2,minEffectiveSamples:2,maxStandardError:0,continuationFallbackRate:0,phase:'sample-budget',equilibriumQuality:'unmeasured',rangeSource:'uniform-preflop-and-action-propagation'};
  }
  return {schema:4,hands:[structuredClone(hand)],sources:[{hash:hand.sourceHash,name:hand.sourceName,text:DEMO_TEXT,importedAt:now,demo:true}],annotations:[{handId:hand.id,note:'Review this spot',bookmarked:true}],analyses:[],studies:[{handId:hand.id,handIdentity:handIdentity(hand),objective:{kind:'chip-ev'},settings,activeJobId:job.id,updatedAt:now}],snapshots:[job]};
}
function forgedExpandedZip(json:string,expandedSize:number,declaredSize=strToU8(json).length):Uint8Array{
  const prefix=strToU8(json),payload=new Uint8Array(expandedSize);payload.set(prefix);payload.fill(32,prefix.length);
  const bytes=new Uint8Array(zipSync({'riverlab-library.json':payload})),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let local=-1,central=-1;
  for(let i=0;i<bytes.length-4;i++){const signature=view.getUint32(i,true);if(signature===0x04034b50&&local<0)local=i;if(signature===0x02014b50&&central<0)central=i;}
  if(local<0||central<0)throw new Error('ZIP headers not found.');view.setUint32(local+22,declaredSize,true);view.setUint32(central+24,declaredSize,true);return bytes;
}
function truncateZipPayload(bytes:Uint8Array):Uint8Array{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let local=-1;
  for(let i=0;i<bytes.length-4;i++)if(view.getUint32(i,true)===0x04034b50){local=i;break;}
  if(local<0)throw new Error('ZIP local header not found.');const compressedSize=view.getUint32(local+18,true),nameLength=view.getUint16(local+26,true),extraLength=view.getUint16(local+28,true),payloadEnd=local+30+nameLength+extraLength+compressedSize;
  if(compressedSize<1||payloadEnd>bytes.length)throw new Error('ZIP payload not found.');return bytes.subarray(0,payloadEnd-1);
}
beforeEach(()=>vi.stubGlobal('indexedDB',new IDBFactory()));afterEach(()=>vi.unstubAllGlobals());
describe('portable library and saved studies',()=>{
  it('never imports a claim that server-local trainer state came with the portable archive',async()=>{
    const input=await fixture();input.snapshots[0].trainingCheckpoint={cursor:3,engine:'outcome-cfr-abstract-v1',savedAt:new Date().toISOString(),bytes:1000,elapsedMs:10,passes:.5,episodes:20};input.snapshots[0].checkpointWarning='from another machine';const restored=(await parseArchive(input)).library.snapshots[0];expect(restored.trainingCheckpoint).toBeUndefined();expect(restored.checkpointWarning).toBeUndefined();
  });
  it('round trips compressed originals, notes, per-hand settings and all decision snapshots',async()=>{
    const input=await fixture(),bytes=await encodeArchive(input),restored=await readArchive(new File([new Uint8Array(bytes)],'backup.zip'));
    expect(restored.warnings).toEqual([]);expect(restored.library.sources).toEqual(input.sources);expect(restored.library.annotations).toEqual(input.annotations);expect(restored.library.studies).toEqual(input.studies);expect(restored.library.snapshots[0].results).toEqual(input.snapshots[0].results);expect(restored.library.snapshots[0].restoredAt).toBeTruthy();
  });
  it('merges idempotently, preserves conflicting hands and notes, and replaces notes only explicitly',async()=>{
    const incoming=await fixture(),empty={...incoming,hands:[],sources:[],annotations:[],studies:[],snapshots:[]};const first=mergeArchive(empty,incoming);expect(first.summary.addedHands).toBe(1);expect(mergeArchive(first.library,incoming).summary.addedHands).toBe(0);
    const changed=structuredClone(incoming);changed.annotations[0].note='incoming';expect(mergeArchive(incoming,changed).library.annotations[0].note).toBe('Review this spot');expect(mergeArchive(incoming,changed,true).library.annotations[0].note).toBe('incoming');
    changed.hands[0].raw+='\nchanged';const conflict=mergeArchive(incoming,changed,true);expect(conflict.summary.conflictingHands).toBe(1);expect(conflict.library.annotations[0].note).toBe('Review this spot');
  });
  it('reconstructs facts from original text and rejects duplicate IDs or unrelated artifacts',async()=>{
    const data=await fixture();data.hands[0].bigBlind=9999;expect((await parseArchive(data)).library.hands[0].bigBlind).toBe(hand.bigBlind);
    data.annotations.push({...data.annotations[0]});await expect(parseArchive(data)).rejects.toThrow('duplicate');data.annotations.pop();
    data.snapshots[0].handIdentity='different';const result=await parseArchive(data);expect(result.library.snapshots).toEqual([]);expect(result.warnings[0]).toContain('Skipped incompatible');
  });
  it('rejects invalid frequencies, objective units and mismatched public prefixes',async()=>{
    for(const mutate of [(j:SessionJob)=>{Object.values(j.results)[0].node.rows[0].actions[0].frequency=2;},(j:SessionJob)=>{Object.values(j.results)[0].model.board=['As'];},(j:SessionJob)=>{j.id='f'.repeat(64);},(j:SessionJob)=>{Object.values(j.results)[0].utility={objective:'icm',unit:'minor-currency',currency:'USD',method:'exact-icm',bounty:'none',assumptions:[]};}]){
      const data=await fixture();mutate(data.snapshots[0]);expect((await parseArchive(data)).library.snapshots).toEqual([]);
    }
  });
  it('restores unfinished work paused and never executes it until explicitly resumed',async()=>{
    const data=await fixture();data.snapshots[0].state='running';data.snapshots[0].results={};const restored=(await parseArchive(data)).library.snapshots[0];expect(restored.state).toBe('cancelled');
    const directory=mkdtempSync(join(tmpdir(),'riverlab-restore-'));let calls=0;const manager=new JobManager(directory,()=>{calls++;return {cancel(){}};});try{const job=manager.restore(hand,restored);expect(calls).toBe(0);manager.start();expect(calls).toBe(0);manager.resume(job.id);expect(calls).toBe(1);expect(()=>manager.restore(hand,{...restored,id:'e'.repeat(64)})).toThrow('identity');}finally{manager.close();if(!resolve(directory).startsWith(resolve(tmpdir())+sep))throw new Error('Unexpected temp path');rmSync(directory,{recursive:true,force:true});}
  });
  it('atomically restores browser records and removes all cached variants with the hand',async()=>{
    const archive=(await parseArchive(await fixture())).library;await restoreLibrary(archive);expect((await exportLibrary()).annotations[0].note).toBe('Review this spot');expect(await listSessionSnapshots(hand.id)).toHaveLength(1);expect((await loadSessionSnapshot(archive.snapshots[0].id))?.results).toEqual(archive.snapshots[0].results);
    await restoreLibrary(archive);expect((await exportLibrary()).hands).toHaveLength(1);await deleteHand(hand.id);expect(await listSessionSnapshots()).toEqual([]);await expect(saveSessionSnapshot(hand,archive.snapshots[0])).rejects.toThrow('removed or changed');
  });
  it('exports legacy libraries and preserves orphan original files during merge',async()=>{
    await saveImport({...parsed,sources:[]});const data=await exportLibrary();const legacy=await parseArchive({...data,schema:3});expect(legacy.library.hands).toHaveLength(5);
    const orphan={hash:'orphan',name:'orphan.txt',text:'kept',demo:false,importedAt:new Date().toISOString()};data.sources.push(orphan);expect(mergeArchive({...data,sources:[]},data).library.sources).toContainEqual(orphan);
  });
  it('rejects malformed, oversized and unrelated ZIP archives',async()=>{
    await expect(readArchive(new File(['{'],'bad.json'))).rejects.toThrow();await expect(readArchive({size:MAX_ARCHIVE_BYTES+1} as File)).rejects.toThrow('128 MB');
    const bytes=zipSync({'unrelated.txt':strToU8('not a library')});await expect(readArchive(new File([new Uint8Array(bytes)],'bad.zip'))).rejects.toThrow();
    const json=JSON.stringify({schema:4,hands:[],sources:[],annotations:[],analyses:[],studies:[],snapshots:[]}),extra=zipSync({'riverlab-library.json':strToU8(json),'extra.txt':strToU8('ignored')});
    await expect(readArchive(new File([new Uint8Array(extra)],'extra.zip'))).rejects.toThrow();
    const valid=zipSync({'riverlab-library.json':strToU8(json)}),truncated=truncateZipPayload(new Uint8Array(valid)),truncatedBuffer=new ArrayBuffer(truncated.byteLength);new Uint8Array(truncatedBuffer).set(truncated);
    await expect(readArchive(new File([truncatedBuffer],'truncated.zip'))).rejects.toThrow();
    await expect(readArchive(new File([json],'legacy.json'))).resolves.toMatchObject({library:{schema:4,hands:[]}});
  });
  it('counts actual ZIP output bytes even when both size headers understate expansion',()=>{
    const json=JSON.stringify({schema:4,hands:[],sources:[],annotations:[],analyses:[],studies:[],snapshots:[]}),bytes=forgedExpandedZip(json,129);
    expect(bytes.length).toBeLessThan(1024);expect(()=>extractArchiveJson(bytes,128)).toThrow();
  });
  it('rejects ZIPs whose actual output disagrees with the declared size',()=>{
    const json=JSON.stringify({schema:4,hands:[],sources:[],annotations:[],analyses:[],studies:[],snapshots:[]}),bytes=forgedExpandedZip(json,129);
    expect(()=>extractArchiveJson(bytes,256)).toThrow('incomplete');
  });
});

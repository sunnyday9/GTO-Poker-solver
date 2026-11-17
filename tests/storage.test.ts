import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { saveImport, loadLibrary, saveAnnotation, exportLibrary, deleteHand, loadHandAnalyses, saveHandAnalysis,saveStudyConfiguration,loadStudyConfigurations } from '../src/storage';
import { demoAnalysis } from '../src/analysis/hand-analysis';
import { handIdentity } from '../src/analysis/hand-analysis';

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => vi.unstubAllGlobals());

describe('durable personal hand library', () => {
  it('upgrades populated version-three objectives while adding empty browser snapshot stores',async()=>{
    const hand=parseText(DEMO_TEXT,'v3.txt','v3',true).hands[0],study={handId:hand.id,handIdentity:handIdentity(hand),objective:{kind:'chip-ev'},updatedAt:new Date().toISOString()};
    await new Promise<void>((resolve,reject)=>{const req=indexedDB.open('riverlab-study-v1',3);req.onupgradeneeded=()=>{for(const name of ['hands','sources','annotations','analyses','studies'])req.result.createObjectStore(name,{keyPath:name==='hands'?'id':name==='sources'?'hash':'handId'});const tx=req.transaction!;tx.objectStore('hands').put(hand);tx.objectStore('studies').put(study);tx.objectStore('annotations').put({handId:hand.id,note:'version three note',bookmarked:true});};req.onsuccess=()=>{req.result.close();resolve();};req.onerror=()=>reject(req.error);});
    const archive=await exportLibrary();expect(archive.studies).toEqual([study]);expect(archive.annotations[0].note).toBe('version three note');expect(archive.snapshots).toEqual([]);
  });
  it('upgrades version-two analyses and notes without replacing existing records',async()=>{
    const hand=parseText(DEMO_TEXT,'v2.txt','v2',true).hands[0],analysis=demoAnalysis(hand)!;
    await new Promise<void>((resolve,reject)=>{const req=indexedDB.open('riverlab-study-v1',2);req.onupgradeneeded=()=>{
      req.result.createObjectStore('hands',{keyPath:'id'}).put(hand);req.result.createObjectStore('sources',{keyPath:'hash'}).put({hash:'v2',name:'v2.txt',text:hand.raw});req.result.createObjectStore('annotations',{keyPath:'handId'}).put({handId:hand.id,note:'preserve v2',bookmarked:true});req.result.createObjectStore('analyses',{keyPath:'handId'}).put(analysis);
    };req.onsuccess=()=>{req.result.close();resolve();};req.onerror=()=>reject(req.error);});
    const archive=await exportLibrary();expect(archive.schema).toBe(4);expect(archive.analyses).toEqual([analysis]);expect(archive.annotations[0].note).toBe('preserve v2');expect(archive.sources[0].text).toBe(hand.raw);expect(archive.studies).toEqual([]);
  });
  it('upgrades a version-one library without losing hands, notes or original sources', async () => {
    const hand = parseText(DEMO_TEXT, 'legacy.txt', 'legacy', true).hands[0];
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('riverlab-study-v1', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('hands', { keyPath: 'id' }).put(hand);
        req.result.createObjectStore('annotations', { keyPath: 'handId' }).put({ handId: hand.id, note: 'Keep this note', bookmarked: true });
        req.result.createObjectStore('sources', { keyPath: 'hash' }).put({ hash: 'legacy', name: 'legacy.txt', text: DEMO_TEXT, demo: true, importedAt: '2026-10-30' });
      };
      req.onsuccess = () => { req.result.close(); resolve(); }; req.onerror = () => reject(req.error);
    });
    expect((await loadLibrary()).hands[0].raw).toBe(hand.raw);
    expect((await loadLibrary()).annotations[0].note).toBe('Keep this note');
    expect((await exportLibrary()).sources[0].text).toBe(DEMO_TEXT);
    expect(await loadHandAnalyses()).toEqual([]);
    await saveHandAnalysis(demoAnalysis(hand)!);
    expect((await loadHandAnalyses())[0].handId).toBe(hand.id);
  });
  it('deduplicates repeated imports, preserves conflicts, and saves notes', async () => {
    const parsed = parseText(DEMO_TEXT, 'test.txt', 'abc');
    const data = { ...parsed, sources: [{ hash: 'abc', name: 'test.txt', text: DEMO_TEXT, importedAt: '2026-10-30', demo: true }] };
    expect((await saveImport(data)).added).toBe(5);
    expect((await saveImport(data)).duplicates).toBe(5);
    const conflict = { ...data, hands: [{ ...data.hands[0], raw: 'different' }] };
    expect((await saveImport(conflict)).conflicts).toHaveLength(1);
    await saveAnnotation({ handId: parsed.hands[0].id, bookmarked: true, note: 'Review river sizing' });
    expect((await loadLibrary()).annotations[0].note).toBe('Review river sizing');
    const backup = await exportLibrary();
    expect(backup.hands[0].raw).not.toBe('different');
    expect(backup.sources[0].text).toBe(DEMO_TEXT);
    await deleteHand(parsed.hands[0].id);
    expect((await loadLibrary()).hands).toHaveLength(4);
    expect((await loadLibrary()).annotations).toHaveLength(0);
  });
  it('merges overlapping note and bookmark patches against the stored annotation', async () => {
    const parsed = parseText(DEMO_TEXT, 'annotations.txt', 'annotations', true);
    await saveImport({ ...parsed, sources: [] });
    const handId = parsed.hands[0].id;
    await saveAnnotation({ handId, bookmarked: false, note: 'Starting note' });

    await Promise.all([
      saveAnnotation({ handId, note: 'Saved before bookmarking' }),
      saveAnnotation({ handId, bookmarked: true }),
    ]);
    expect((await loadLibrary()).annotations).toContainEqual({ handId, bookmarked: true, note: 'Saved before bookmarking' });

    await saveAnnotation({ handId, bookmarked: false, note: 'Reset note' });
    await Promise.all([
      saveAnnotation({ handId, bookmarked: true }),
      saveAnnotation({ handId, note: 'Saved after bookmarking' }),
    ]);
    expect((await loadLibrary()).annotations).toContainEqual({ handId, bookmarked: true, note: 'Saved after bookmarking' });

    await deleteHand(handId);
    await expect(saveAnnotation({ handId, note: 'Must not recreate the removed hand' })).rejects.toThrow('removed');
    expect((await loadLibrary()).annotations).not.toContainEqual(expect.objectContaining({ handId }));
  });
  it('exports and deletes attached analyses, and refuses stale writes after a hand is removed', async () => {
    const parsed = parseText(DEMO_TEXT, 'demo.txt', 'analysis-source', true);
    await saveImport({ ...parsed, sources: [] });
    const record = demoAnalysis(parsed.hands[0])!;
    await saveHandAnalysis(record);
    expect((await exportLibrary()).analyses).toHaveLength(1);
    expect((await exportLibrary()).schema).toBe(4);
    await deleteHand(record.handId);
    expect(await loadHandAnalyses()).toEqual([]);
    await expect(saveHandAnalysis(record)).rejects.toThrow('removed or changed');
  });
  it('persists objective configurations and removes them with their source hand',async()=>{
    const parsed=parseText(DEMO_TEXT,'demo.txt','studies',true);await saveImport({...parsed,sources:[]});const hand=parsed.hands[0];
    const record={handId:hand.id,handIdentity:handIdentity(hand),objective:{kind:'chip-ev' as const},updatedAt:new Date().toISOString()};
    await saveStudyConfiguration(record);expect(await loadStudyConfigurations()).toEqual([record]);expect((await exportLibrary()).studies).toEqual([record]);
    await deleteHand(hand.id);expect(await loadStudyConfigurations()).toEqual([]);await expect(saveStudyConfiguration(record)).rejects.toThrow('removed or changed');
  });
});

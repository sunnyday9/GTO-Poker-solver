import type { Annotation, Hand, ImportProblem, ParsedImport, SourceFile } from './domain/types';
import type { HandAnalysis } from './analysis/hand-analysis';
import { handIdentity } from './analysis/hand-analysis';
import type { StudyConfiguration } from './analysis/objective';
import type { SessionJob,SessionJobSummary } from './analysis/session-contract';
import { summarizeJob } from './analysis/snapshot-validation';
import { mergeArchive } from './library/archive';
import type { LibraryArchive,RestoreSummary } from './library/archive';

const DB_NAME = 'riverlab-study-v1';
const request = <T>(req: IDBRequest<T>) => new Promise<T>((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });

async function database(): Promise<IDBDatabase> {
  const req = indexedDB.open(DB_NAME, 4);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains('hands')) req.result.createObjectStore('hands', { keyPath: 'id' });
    if (!req.result.objectStoreNames.contains('sources')) req.result.createObjectStore('sources', { keyPath: 'hash' });
    if (!req.result.objectStoreNames.contains('annotations')) req.result.createObjectStore('annotations', { keyPath: 'handId' });
    if (!req.result.objectStoreNames.contains('analyses')) req.result.createObjectStore('analyses', { keyPath: 'handId' });
    if (!req.result.objectStoreNames.contains('studies')) req.result.createObjectStore('studies', { keyPath: 'handId' });
    if (!req.result.objectStoreNames.contains('snapshots')) {const store=req.result.createObjectStore('snapshots',{keyPath:'id'});store.createIndex('handId','handId');}
    if (!req.result.objectStoreNames.contains('snapshotSummaries')) {const store=req.result.createObjectStore('snapshotSummaries',{keyPath:'id'});store.createIndex('handId','handId');}
  };
  return request(req);
}

async function transaction<T>(stores: string[], mode: IDBTransactionMode, fn: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await database(), tx = db.transaction(stores, mode);
  const done = new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Local storage transaction was aborted.')); });
  try {
    const result = await fn(tx);
    await done;
    return result;
  } catch (error) {
    try { tx.abort(); } catch { /* It may have already completed or aborted. */ }
    await done.catch(() => undefined);
    throw error;
  } finally { db.close(); }
}

export function loadLibrary(): Promise<{ hands: Hand[]; annotations: Annotation[] }> {
  return transaction(['hands', 'annotations'], 'readonly', async tx => ({
    hands: await request(tx.objectStore('hands').getAll()), annotations: await request(tx.objectStore('annotations').getAll()),
  }));
}

export function saveImport(parsed: ParsedImport): Promise<{ added: number; duplicates: number; conflicts: ImportProblem[] }> {
  return transaction(['hands', 'sources'], 'readwrite', async tx => {
    const store = tx.objectStore('hands'); let added = 0, duplicates = 0;
    const conflicts: ImportProblem[] = [];
    for (const source of parsed.sources) tx.objectStore('sources').put(source);
    for (const hand of parsed.hands) {
      const existing: Hand | undefined = await request(store.get(hand.id));
      if (existing) {
        if (existing.raw === hand.raw && existing.tournamentId === hand.tournamentId) duplicates++;
        else conflicts.push({ source: hand.sourceName, handId: hand.id, message: 'This hand ID already exists with different contents. The existing hand was preserved.' });
      } else { store.add(hand); added++; }
    }
    return { added, duplicates, conflicts };
  });
}

export function saveAnnotation(patch: Pick<Annotation, 'handId'> & Partial<Omit<Annotation, 'handId'>>): Promise<void> {
  return transaction(['hands', 'annotations'], 'readwrite', async tx => {
    const hand: Hand | undefined = await request(tx.objectStore('hands').get(patch.handId));
    if (!hand) throw new Error('The hand was removed.');
    const store = tx.objectStore('annotations');
    const current: Annotation | undefined = await request(store.get(patch.handId));
    store.put({
      handId: patch.handId,
      bookmarked: patch.bookmarked ?? current?.bookmarked ?? false,
      note: patch.note ?? current?.note ?? '',
    });
  });
}

export function loadSource(hash: string): Promise<SourceFile | undefined> {
  return transaction(['sources'], 'readonly', tx => request(tx.objectStore('sources').get(hash)));
}

export function deleteHand(id: string): Promise<void> {
  return transaction(['hands', 'annotations', 'sources', 'analyses','studies','snapshots','snapshotSummaries'], 'readwrite', async tx => {
    const store = tx.objectStore('hands');
    const hand: Hand | undefined = await request(store.get(id));
    store.delete(id); tx.objectStore('annotations').delete(id); tx.objectStore('analyses').delete(id);
    tx.objectStore('studies').delete(id);
    const keys=await request(tx.objectStore('snapshots').index('handId').getAllKeys(id));for(const key of keys){tx.objectStore('snapshots').delete(key);tx.objectStore('snapshotSummaries').delete(key);}
    if (hand) {
      const remaining: Hand[] = await request(store.getAll());
      if (!remaining.some(h => h.sourceHash === hand.sourceHash)) tx.objectStore('sources').delete(hand.sourceHash);
    }
  });
}

export function loadHandAnalyses(): Promise<HandAnalysis[]> {
  return transaction(['analyses'], 'readonly', tx => request(tx.objectStore('analyses').getAll()));
}
export function saveHandAnalysis(record: HandAnalysis): Promise<void> {
  return transaction(['hands', 'analyses'], 'readwrite', async tx => {
    const hand: Hand | undefined = await request(tx.objectStore('hands').get(record.handId));
    if (!hand || handIdentity(hand) !== record.handIdentity) throw new Error('The analysed hand was removed or changed.');
    tx.objectStore('analyses').put(record);
  });
}

export function loadStudyConfigurations():Promise<StudyConfiguration[]>{return transaction(['studies'],'readonly',tx=>request(tx.objectStore('studies').getAll()));}
export function saveStudyConfiguration(record:StudyConfiguration):Promise<void>{
  return transaction(['hands','studies'],'readwrite',async tx=>{const hand:Hand|undefined=await request(tx.objectStore('hands').get(record.handId));if(!hand||handIdentity(hand)!==record.handIdentity)throw new Error('The study hand was removed or changed.');tx.objectStore('studies').put(record);});
}
const archiveStores=['hands','annotations','sources','analyses','studies','snapshots','snapshotSummaries'];
async function readLibrary(tx:IDBTransaction):Promise<LibraryArchive>{
  const [hands,annotations,sources,analyses,studies,snapshots]=await Promise.all(archiveStores.slice(0,6).map(name=>request(tx.objectStore(name).getAll())));
  return {schema:4,hands,annotations,sources,analyses,studies,snapshots};
}
export function exportLibrary():Promise<LibraryArchive>{return transaction(archiveStores,'readonly',readLibrary);}
export function loadSessionSnapshot(id:string):Promise<SessionJob|undefined>{return transaction(['snapshots'],'readonly',tx=>request(tx.objectStore('snapshots').get(id)));}
export function listSessionSnapshots(handId?:string):Promise<SessionJobSummary[]>{return transaction(['snapshotSummaries'],'readonly',tx=>request(handId?tx.objectStore('snapshotSummaries').index('handId').getAll(handId):tx.objectStore('snapshotSummaries').getAll()));}
export function saveSessionSnapshot(hand:Hand,job:SessionJob):Promise<void>{return transaction(['hands','snapshots','snapshotSummaries'],'readwrite',async tx=>{
  const current:Hand|undefined=await request(tx.objectStore('hands').get(hand.id));if(!current||handIdentity(current)!==job.handIdentity)throw new Error('The snapshot hand was removed or changed.');
  const previous:SessionJob|undefined=await request(tx.objectStore('snapshots').get(job.id));if(previous?.updatedAt===job.updatedAt&&previous.state===job.state)return;
  tx.objectStore('snapshots').put(job);tx.objectStore('snapshotSummaries').put(summarizeJob(job));
});}
export function restoreLibrary(library:LibraryArchive,replaceStudyData=false):Promise<RestoreSummary>{return transaction(archiveStores,'readwrite',async tx=>{
  const merged=mergeArchive(await readLibrary(tx),library,replaceStudyData);
  for(const name of ['hands','annotations','sources','analyses','studies','snapshots']as const)for(const record of merged.library[name])tx.objectStore(name).put(record);
  for(const snapshot of merged.library.snapshots)tx.objectStore('snapshotSummaries').put(summarizeJob(snapshot));return merged.summary;
});}

import { zip,Unzip,UnzipInflate,strToU8 } from 'fflate';
import { parseHand } from '../domain/parser';
import type { Hand,Annotation,SourceFile } from '../domain/types';
import { configureHand,handIdentity,usableResult } from '../analysis/hand-analysis';
import type { HandAnalysis } from '../analysis/hand-analysis';
import { validateObjective } from '../analysis/objective';
import type { StudyConfiguration } from '../analysis/objective';
import type { SessionJob } from '../analysis/session-contract';
import { normalizeSessionSettings } from '../analysis/session-settings';
import { browserJobId } from '../analysis/session-identity';
import { validateNode,validateSnapshot } from '../analysis/snapshot-validation';

export interface LibraryArchive {schema:4;hands:Hand[];sources:SourceFile[];annotations:Annotation[];analyses:HandAnalysis[];studies:StudyConfiguration[];snapshots:SessionJob[]}
export interface ParsedArchive {library:LibraryArchive;warnings:string[]}
export const MAX_ARCHIVE_BYTES=128*1024*1024;
const text=(s:unknown,max:number)=>typeof s==='string'&&s.length<=max;
/** Rebuild hand facts from preserved text; JSON cannot override the source's betting state. */
export async function parseArchive(value:unknown):Promise<ParsedArchive>{
  const data=value as Partial<LibraryArchive>&{localSessionAnalyses?:SessionJob[]};
  if(!data||![1,2,3,4].includes(data.schema!)||!Array.isArray(data.hands)||data.hands.length>10000)throw new Error('Unsupported library archive.');
  const list=<T,>(input:T[]|undefined,limit:number):T[]=>{if(input===undefined)return [];if(!Array.isArray(input)||input.length>limit)throw new Error('Archive contains too many or malformed records.');return input;};
  const hands=data.hands.map(h=>{if(!h||!text(h.raw,10_000_000)||!text(h.sourceName,1000)||!text(h.sourceHash,256)||!text(h.parserVersion,128)||typeof h.demo!=='boolean')throw new Error('Invalid archived hand.');const parsed=parseHand(h.raw,h.sourceName,h.sourceHash,h.demo);if(parsed.id!==h.id||parsed.tournamentId!==h.tournamentId)throw new Error('Archived hand identity disagrees with its original text.');return {...parsed,parserVersion:h.parserVersion};});
  if(new Set(hands.map(h=>h.id)).size!==hands.length)throw new Error('Archive contains duplicate hand IDs.');
  const byId=new Map(hands.map(h=>[h.id,h])),warnings:string[]=[];
  const sources=list(data.sources,10000).map(s=>{if(!s||!text(s.hash,256)||!text(s.name,1000)||!text(s.text,40_000_000)||!text(s.importedAt,128)||typeof s.demo!=='boolean')throw new Error('Invalid archived source file.');return s;});
  if(new Set(sources.map(s=>s.hash)).size!==sources.length)throw new Error('Archive contains duplicate source hashes.');
  const annotations=list(data.annotations,10000).filter(a=>{if(!a||!text(a.handId,256)||!text(a.note,10000)||typeof a.bookmarked!=='boolean')throw new Error('Invalid archived note.');return byId.has(a.handId);});
  const studies:StudyConfiguration[]=[];
  for(const s of list(data.studies,10000)){try{const hand=byId.get(s.handId);if(!hand||s.handIdentity!==handIdentity(hand)||!text(s.updatedAt,128))throw new Error();studies.push({...s,objective:validateObjective(hand,s.objective),...(s.settings?{settings:normalizeSessionSettings(s.settings)}:{})});}catch{warnings.push(`Skipped incompatible tournament setup: ${s?.handId??'unknown'}`);}}
  const analyses:HandAnalysis[]=[];
  for(const a of list(data.analyses,10000)){try{const hand=byId.get(a.handId);if(!hand||a.handIdentity!==handIdentity(hand))throw new Error();const canonical=configureHand(hand,a.form,a.origin);if(canonical.rootCursor!==a.rootCursor)throw new Error();if(a.result){if(!usableResult(a))throw new Error();for(const node of Object.values(a.result.nodes))validateNode(node,a.result.summary.specification.board,2);}analyses.push(a);}catch{warnings.push(`Skipped incompatible river study: ${a?.handId??'unknown'}`);}}
  const snapshots:SessionJob[]=[];
  for(const input of list(data.snapshots??data.localSessionAnalyses,1000)){try{const hand=byId.get(input.handId);if(!hand)throw new Error();const job=validateSnapshot(hand,input,true);delete job.trainingCheckpoint;delete job.checkpointWarning;if(await browserJobId(hand,job.settings,job.objective)!==job.id)throw new Error();snapshots.push({...job,restoredAt:input.restoredAt??new Date().toISOString()});}catch{warnings.push(`Skipped incompatible computed study: ${input?.handId??'unknown'}`);}}
  for(const ids of [annotations.map(a=>a.handId),studies.map(s=>s.handId),analyses.map(a=>a.handId),snapshots.map(s=>s.id)])if(new Set(ids).size!==ids.length)throw new Error('Archive contains duplicate attached records.');
  for(const h of hands)if(h.sourceHash&&!sources.some(s=>s.hash===h.sourceHash))warnings.push(`Original source file missing; hand text retained: ${h.id}`);
  return {library:{schema:4,hands,sources,annotations,studies,analyses,snapshots},warnings};
}
/** Extract the one supported ZIP member while counting bytes emitted by the inflater.
 * maxExpandedBytes may only lower the production cap; it is exposed for bounded regressions.
 */
export function extractArchiveJson(bytes:Uint8Array,maxExpandedBytes=MAX_ARCHIVE_BYTES):string{
  if(bytes.byteLength>MAX_ARCHIVE_BYTES)throw new Error('Backup exceeds the 128 MB limit.');
  const limit=Math.min(MAX_ARCHIVE_BYTES,maxExpandedBytes);
  if(!Number.isSafeInteger(limit)||limit<0)throw new Error('Invalid archive expansion limit.');
  let entryCount=0,expandedBytes=0,declaredSize:number|undefined,complete=false,failure:Error|undefined;
  const parts:string[]=[],decoder=new TextDecoder('utf-8',{fatal:true});
  const reject=(error:Error):never=>{failure=error;throw error;};
  const unzipper=new Unzip(file=>{
    entryCount++;
    if(entryCount!==1||file.name!=='riverlab-library.json')reject(new Error('Unsupported or oversized backup ZIP.'));
    if(file.originalSize!==undefined&&(!Number.isSafeInteger(file.originalSize)||file.originalSize>limit))reject(new Error('Unsupported or oversized backup ZIP.'));
    if(file.size!==undefined&&(!Number.isSafeInteger(file.size)||file.size>MAX_ARCHIVE_BYTES))reject(new Error('Unsupported or oversized backup ZIP.'));
    declaredSize=file.originalSize;
    file.ondata=(error,data,final)=>{
      if(failure)return;
      if(error){failure=error instanceof Error?error:new Error('Invalid backup ZIP.');return;}
      if(!data)return;
      if(expandedBytes+data.byteLength>limit)reject(new Error('Backup exceeds the 128 MB limit.'));
      expandedBytes+=data.byteLength;
      try{parts.push(decoder.decode(data,{stream:!final}));}catch(error){reject(error instanceof Error?error:new Error('Invalid UTF-8 in backup ZIP.'));}
      if(final)complete=true;
    };
    try{file.start();}catch(error){reject(error instanceof Error?error:new Error('Invalid backup ZIP.'));}
  });
  unzipper.register(UnzipInflate);
  for(let offset=0;offset<bytes.length;offset+=16_384){
    if(failure)break;
    const end=Math.min(bytes.length,offset+16_384);
    try{unzipper.push(bytes.subarray(offset,end),end===bytes.length);}catch(error){if(!failure)failure=error instanceof Error?error:new Error('Invalid backup ZIP.');}
  }
  if(failure)throw failure;
  if(entryCount!==1||!complete)throw new Error('Invalid or incomplete backup ZIP.');
  if(declaredSize!==undefined&&expandedBytes!==declaredSize)throw new Error('Invalid or incomplete backup ZIP.');
  return parts.join('');
}
export async function readArchive(file:File):Promise<ParsedArchive>{
  if(file.size>MAX_ARCHIVE_BYTES)throw new Error('Backup exceeds the 128 MB limit.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const json=bytes[0]===80&&bytes[1]===75?extractArchiveJson(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  return parseArchive(JSON.parse(json));
}
export async function encodeArchive(library:LibraryArchive):Promise<Uint8Array>{
  if(library.hands.length>10000||library.sources.length>10000||library.snapshots.length>1000)throw new Error('Split the library into smaller backups: the record limit was exceeded.');
  const bytes=strToU8(JSON.stringify(library));if(bytes.length>MAX_ARCHIVE_BYTES)throw new Error('Backup exceeds the 128 MB limit.');
  return new Promise((resolve,reject)=>zip({'riverlab-library.json':bytes},{level:6},(error,result)=>error?reject(error):resolve(result)));
}

export interface RestoreSummary {addedHands:number;duplicateHands:number;conflictingHands:number;restoredNotes:number;restoredSetups:number;restoredRiverStudies:number;restoredSnapshots:number;preservedExisting:number}
/** Deterministic merge plan; conflicts never replace a hand or a colliding original source. */
export function mergeArchive(current:LibraryArchive,incoming:LibraryArchive,replaceStudyData=false):{library:LibraryArchive;summary:RestoreSummary}{
  const summary:RestoreSummary={addedHands:0,duplicateHands:0,conflictingHands:0,restoredNotes:0,restoredSetups:0,restoredRiverStudies:0,restoredSnapshots:0,preservedExisting:0};
  const hands=new Map(current.hands.map(h=>[h.id,h])),sources=new Map(current.sources.map(s=>[s.hash,s]));const accepted=new Set<string>();
  for(const hand of incoming.hands){const existing=hands.get(hand.id),source=incoming.sources.find(s=>s.hash===hand.sourceHash),localSource=sources.get(hand.sourceHash);
    if((existing&&handIdentity(existing)!==handIdentity(hand))||(source&&localSource&&source.text!==localSource.text)){summary.conflictingHands++;continue;}
    accepted.add(hand.id);if(existing)summary.duplicateHands++;else{hands.set(hand.id,hand);summary.addedHands++;}if(source&&!localSource)sources.set(source.hash,source);
  }
  for(const source of incoming.sources)if(!sources.has(source.hash))sources.set(source.hash,source);
  const merge=<T,>(old:T[],next:T[],key:(v:T)=>string,hand:(v:T)=>string,counter:keyof RestoreSummary)=>{const map=new Map(old.map(v=>[key(v),v]));for(const item of next)if(accepted.has(hand(item))){if(map.has(key(item))&&!replaceStudyData){summary.preservedExisting++;continue;}map.set(key(item),item);summary[counter]++;}return [...map.values()];};
  return {library:{schema:4,hands:[...hands.values()],sources:[...sources.values()],annotations:merge(current.annotations,incoming.annotations,a=>a.handId,a=>a.handId,'restoredNotes'),studies:merge(current.studies,incoming.studies,s=>s.handId,s=>s.handId,'restoredSetups'),analyses:merge(current.analyses,incoming.analyses,a=>a.handId,a=>a.handId,'restoredRiverStudies'),snapshots:merge(current.snapshots,incoming.snapshots,s=>s.id,s=>s.handId,'restoredSnapshots')},summary};
}

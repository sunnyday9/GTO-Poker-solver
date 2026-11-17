import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {contextKey,semanticSlots,lift} from '../solver-accuracy-public-context/context';
import type {PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
export interface FrozenAttack{target:number;seed:number;reader:PolicyReader;fingerprint:()=>string}
/** Compact lookup-only reproduction of the sealed response policy. Original
 * target fallback stays bound to its original baseline, never new opponents. */
export function loadAttacks(protocol:string,id:string):{attacks:FrozenAttack[];fingerprint:()=>string}{
 const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),manifest=read(join(protocol,'attacks.json')),group=manifest.find((r:any)=>r.id===id);if(!group)return{attacks:[],fingerprint:()=>''};const baseline=restoreReader(group.referenceCase,join(protocol,group.baseDirectory)),before=baseline.fingerprint();assert.equal(before,group.baselineFingerprint);
 const attacks=group.responses.map((r:any)=>{const t=new OutcomeCfr(1,250000);t.restore(JSON.parse(gunzipSync(readFileSync(join(protocol,r.checkpointFile))).toString()));const fingerprint=()=>createHash('sha256').update(JSON.stringify({target:r.target,trainer:t.checkpoint()})).digest('hex');assert.equal(fingerprint(),r.responseFingerprint);
  const reader:PolicyReader={policyAt:()=>{throw Error('Historical response requires explicit own/public observation');},policyAtPublic:o=>{if(o.player!==r.target)throw Error('Wrong historical response actor');const map=semanticSlots(baseline.compiled.model.config,o),node=t.nodes.get(contextKey(baseline.compiled.model.config,o,map.slots));if(node&&node.actions.join('|')!==map.slots.join('|'))throw Error('Historical response menu mismatch');const sum=node?.sums.reduce((a,b)=>a+b,0)??0;const original=()=>{const p=baseline.reader.policyAtPublic!(o).frequencies;return p.map(v=>.99*v+.01/p.length);};return{frequencies:sum?lift(map,node!.sums.map(v=>v/sum)):original(),covered:false,abstractCovered:sum>0,source:sum?'trained-unilateral-context-response':'smoothed-fixed-target-fallback'};}};return{target:r.target,seed:r.seed,reader,fingerprint};});
 return{attacks,fingerprint:()=>{assert.equal(baseline.fingerprint(),before);return createHash('sha256').update(JSON.stringify(attacks.map((r:FrozenAttack)=>[r.target,r.seed,r.fingerprint()]))).digest('hex');}};
}

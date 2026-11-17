import assert from 'node:assert/strict';
import {readFileSync,openSync,readSync,closeSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {ResponseProfile} from './profile';
export const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
export const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
export function prefix(path:string,size:number){const fd=openSync(path,'r'),b=Buffer.alloc(size);try{let got=0;while(got<size){const n=readSync(fd,b,got,size-got,got);assert.ok(n>0,'Truncated replay input');got+=n;}return b;}finally{closeSync(fd);}}
export function restoreAudit(protocol:string,slot:number){
 const c=read(join(protocol,'cases.json'))[slot],directory=resolve('output/solver-accuracy-unilateral-responses',c.phase+'-results-v1','artifacts',`slot-${String(slot).padStart(3,'0')}`),r=read(join(directory,'result.json'));assert.equal(r.status,'evaluated');assert.equal(r.manifestSha256,sha(join(protocol,'manifest.json')));
 const loaded=restoreReader(c.referenceCase,join(protocol,c.baseDirectory)),response=new ResponseProfile(loaded.compiled,loaded.reader,c.target,c.seed,performance.now()+120000,c.maxUpdates);response.trainer.restore(JSON.parse(gunzipSync(readFileSync(join(directory,'response-checkpoint.json.gz'))).toString()));response.freeze();const fingerprint=()=>createHash('sha256').update(JSON.stringify({target:c.target,trainer:response.trainer.checkpoint()})).digest('hex');assert.equal(loaded.fingerprint(),r.baselineFingerprint);assert.equal(fingerprint(),r.responseFingerprint);return{c,r,directory,loaded,response,fingerprint};
}

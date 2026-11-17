import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {ContextProfile,ContextPriorProfile} from './profile';
import type {PolicyReader} from './evaluate';
/** Research lookup reconstruction only. Deliberately has no training API. */
export function restoreReader(c:any,directory:string){
 const result=JSON.parse(readFileSync(join(directory,'result.json'),'utf8'));assert.equal(result.status,'evaluated');const compiled=compileGeneralPosition(c.position),components:Record<string,any>={};let profile:PolicyReader;
 const restore=(name:string,t:any)=>{t.restore(JSON.parse(gunzipSync(readFileSync(join(directory,name+'-checkpoint.json.gz'))).toString()));components[name]=t;};
 if(c.method==='v9'){const p=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:120000,maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation);restore('exact',Reflect.get(p,'trainer'));profile=p;}
 else{const bp=new ContextProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates);restore('context',bp.trainer);bp.freeze();if(c.method==='context')profile=bp;else{const p=new ContextPriorProfile(compiled,bp,c.seed^0x3c6ef372,performance.now()+120000,c.maxUpdates);restore('exact',Reflect.get(p.exact,'trainer'));profile=p;}}
 const fingerprint=()=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.checkpoint()])))).digest('hex');assert.equal(fingerprint(),result.profileFingerprint);return{reader:profile,compiled,result,fingerprint};
}

import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite saved replay');mkdirSync(out,{recursive:true});
const protocol=resolve('output/solver-accuracy-texas/acceptance-v1'),path=resolve('output/solver-accuracy-texas/acceptance-results-v1/artifacts'),read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const {evaluateRiver}=await import(pathToFileURL(join(protocol,'source/scripts/solver-accuracy-texas/reference.ts')).href),cases=read(join(protocol,'cases.json')),selected=['unseen-3way-chip-ev-board1-candidate-61511','unseen-6way-icm-board1-candidate-61511','unseen-9way-chip-ev-board1-candidate-61511'],results=[];
for(const id of selected){const row=read(join(path,id+'.json')),f=cases.find((f:any)=>f.id===row.caseId),profile=new Map(row.profile.map((p:any)=>[JSON.stringify([p.actor,p.cards,p.history]),p]));
 const result=evaluateRiver(f,(s:any,h:any,a:string[])=>{const p:any=profile.get(JSON.stringify([s.actor,h.cards,s.history]));if(!p||JSON.stringify(p.actions)!==JSON.stringify(a))throw Error('Saved profile missing/mismatched');return p.frequencies;},25000);let maxError=0;for(const key of ['value','bestResponse','gains'])result[key].forEach((v:number,p:number)=>maxError=Math.max(maxError,Math.abs(v-row.evaluation[key][p])));if(maxError>1e-12)throw Error('Saved replay differs');results.push({id,status:'passed',originalGrade:row.grade,maxError,evaluation:result});
}
writeFileSync(join(out,'replay.json'),JSON.stringify({status:'passed',results,manifestSha256:createHash('sha256').update(readFileSync(join(protocol,'manifest.json'))).digest('hex'),solverCalls:0,boundary:'Independent reevaluation of saved policies, including two weighted numerical failures; no solver calls.'},null,2));console.log(JSON.stringify(results));

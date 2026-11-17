import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {computeSharedPolicy} from '../../src/practice/shared-policy';
const out=resolve(process.argv[2]),variant=process.argv[3]??'candidate';if(existsSync(out))throw Error('Never overwrite practice repro');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const inputs=['practice-hands-v1','practice-streets-v1'].flatMap(name=>JSON.parse(readFileSync(`output/solver-accuracy-next/${name}/artifacts/report.json`,'utf8')).results.flatMap((r:any)=>r.decisions.filter((d:any)=>d.reply?.record.solver.selectedRowSource==='uniform-untrained').map((d:any)=>({seed:r.case.seed,query:d.query,oldRecord:d.reply.record}))));
writeFileSync(join(out,'inputs.json'),JSON.stringify({variant,inputs,sourceHashes:Object.fromEntries(['src/solver/general-solver.ts','src/solver/external-cfr.ts','src/practice/shared-policy.ts'].map(p=>[p,sha(p)])),boundary:'Only authored previous QA queries; no owner histories or actual hidden cards/future boards.'},null,2));
const solve=variant==='baseline'?(await import(pathToFileURL(resolve('output/solver-accuracy-texas/baseline-v1/source/src/practice/shared-policy.ts')).href)).computeSharedPolicy:computeSharedPolicy,results=[];
for(const c of inputs){let result:any;const start=performance.now();try{const reply=solve(c.query);result={seed:c.seed,status:'completed',record:reply.record,action:reply.action,query:c.query};}catch(error){result={seed:c.seed,status:'execution-failure',error:String(error),stack:(error as Error).stack};}result.elapsedMs=performance.now()-start;results.push(result);console.log(JSON.stringify({seed:c.seed,status:result.status,source:result.record?.solver.selectedRowSource,updates:result.record?.episodes,error:result.error}));}
writeFileSync(join(out,'report.json'),JSON.stringify({variant,results},null,2));if(results.some(r=>r.status!=='completed'))process.exitCode=2;

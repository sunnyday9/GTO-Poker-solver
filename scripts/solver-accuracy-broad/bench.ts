import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
const variant=process.argv[2],out=resolve(process.argv[3]),maxUpdates=Number(process.argv[4]??10000);
if(existsSync(out))throw Error('Never overwrite benchmark');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const baseline=resolve('output/solver-accuracy-broad/baseline-v1'),old=read(join(baseline,'manifest.json'));for(const[p,h]of Object.entries(old.sourceHashes))if(sha(join(baseline,'source',p))!==h)throw Error('Baseline drift');
const Solver=variant==='baseline'?(await import(pathToFileURL(join(baseline,'source/src/solver/general-solver.ts')).href)).GeneralSolver:GeneralSolver;
const cases:any[]=[];
for(const f of read('output/solver-accuracy-texas/acceptance-v1/cases.json').filter((f:any)=>['unseen-6way-chip-ev-board1','unseen-6way-icm-board1','unseen-9way-chip-ev-board2'].includes(f.id)))cases.push({id:f.id,updates:maxUpdates,position:{street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map((r:any[])=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}});
for(const c of read('output/solver-accuracy-next/broader-v2/cases.json').filter((c:any)=>c.kind==='preflop-execution'&&/preflop-(6|9)way-(20|100)bb-/.test(c.id)))cases.push({...c,updates:1000});
writeFileSync(join(out,'protocol.json'),JSON.stringify({variant,cases,seed:61511,maxMs:120000,maxInformationSets:250000,baselineManifestSha256:sha(join(baseline,'manifest.json')),productionHashes:Object.fromEntries(['src/solver/general-solver.ts','src/solver/external-cfr.ts','src/solver/holdem.ts'].map(p=>[p,sha(p)])),boundary:'Exposed fixed-update private-deal performance and semantic controls; broad preflop controls have no accuracy grade.'},null,2));
const results=[];
for(const c of cases){const start=performance.now(),cpu=process.cpuUsage();let result:any;
 try{const compiled=compileGeneralPosition(c.position),s=new Solver(compiled.model,compiled.priors,{seed:61511,maxUpdates:c.updates,maxMs:120000,maxInformationSets:250000},compiled.valuation);while(s.step()){}
 const elapsedMs=performance.now()-start,t=(s as any).trainer,hash=createHash('sha256');for(const[k,n]of [...t.nodes.entries()].sort(([a],[b])=>a.localeCompare(b)) as any[])hash.update(JSON.stringify([k,n]));
 hash.update(JSON.stringify([t.episodes,t.rng.state,(s as any).rng.state,(s as any).attempts]));
 result={id:c.id,variant,status:'completed',elapsedMs,cpu:process.cpuUsage(cpu),diagnostics:s.diagnostics(),stateSha256:hash.digest('hex'),rootSha256:createHash('sha256').update(JSON.stringify(s.rootPolicies())).digest('hex'),memory:process.memoryUsage()};
 }catch(error){result={id:c.id,variant,status:'execution-failure',error:String(error),stack:(error as Error).stack};}
 results.push(result);writeFileSync(join(out,c.id+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}
writeFileSync(join(out,'report.json'),JSON.stringify({results},null,2));if(results.some(r=>r.status!=='completed'))process.exitCode=1;

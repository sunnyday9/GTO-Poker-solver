import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite benchmark');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),baseline=resolve('output/solver-accuracy-broad/exposed-paired-v1'),manifest=read(join(baseline,'manifest.json'));
for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(baseline,'source',p))!==h)throw Error('Baseline drift');
const {GeneralSolver:Baseline}=await import(pathToFileURL(join(baseline,'source/src/solver/general-solver.ts')).href),cases:any[]=[];
for(const f of read('output/solver-accuracy-texas/acceptance-v1/cases.json').filter((f:any)=>['unseen-6way-chip-ev-board1','unseen-6way-icm-board1','unseen-9way-chip-ev-board2'].includes(f.id)))cases.push({id:f.id,updates:10000,position:{street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map((r:any[])=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}});
for(const players of [6,9])for(const bb of [20,100])for(const objective of ['chip-ev','icm'])cases.push({id:`preflop-${players}way-${bb}bb-${objective}`,updates:1000,position:{street:'preflop',stacks:Array.from({length:players},(_,p)=>100*bb+(p%3)*100),button:players-1,smallBlind:50,bigBlind:100,ante:10,board:[],actions:['r:250','r:700','r:1600'],ranges:Array(players).fill('22+,A2s+,KTs+,QJs'),objective,payouts:Array.from({length:players},(_,p)=>(players-p)**2*100)}});
writeFileSync(join(out,'inputs.json'),JSON.stringify({cases,seed:83117,baselineManifestSha256:sha(join(baseline,'manifest.json')),candidateSourceHashes:Object.fromEntries(['src/solver/general-solver.ts','src/solver/range-profile.ts','src/solver/cards.ts'].map(p=>[p,sha(p)])),boundary:'Fixed-update v4-cache/v5 controls. River keys normalized only by sorting flop for state equality; preflop trajectories intentionally differ. Preflop throughput/coverage is execution evidence, not strategy quality.'},null,2));
const results=[];
for(let i=0;i<cases.length;i++)for(const variant of (i%2?['candidate','baseline']:['baseline','candidate'])){const c=cases[i],started=performance.now();let row:any;
 try{const p=compileGeneralPosition(c.position),Solver=variant==='baseline'?Baseline:GeneralSolver,s=new Solver(p.model,p.priors,{seed:83117,maxUpdates:c.updates,maxMs:120000,maxInformationSets:250000},p.valuation);while(s.step()){}
 const elapsedMs=performance.now()-started,t=(s as any).trainer,entries=[...t.nodes.entries()].map(([key,n]:any)=>{const fields=JSON.parse(key);fields[2]=[...fields[2].slice(0,3)].sort((a:number,b:number)=>a-b).concat(fields[2].slice(3));return[JSON.stringify(fields),n];}).sort(([a],[b])=>a.localeCompare(b)),hash=createHash('sha256');for(const e of entries)hash.update(JSON.stringify(e));hash.update(JSON.stringify([t.episodes,t.rng.state,(s as any).rng.state,(s as any).attempts]));
 row={id:c.id,variant,status:'completed',elapsedMs,diagnostics:s.diagnostics(),canonicalStateSha256:hash.digest('hex'),rootSha256:createHash('sha256').update(JSON.stringify(s.rootPolicies())).digest('hex'),grade:null};
 }catch(error){row={id:c.id,variant,status:'execution-failure',error:String(error),grade:null};}
 results.push(row);console.log(JSON.stringify(row));writeFileSync(join(out,c.id+'-'+variant+'.json'),JSON.stringify(row,null,2));
}
const pairs=cases.map(c=>{const a=results.find(r=>r.id===c.id&&r.variant==='baseline'),b=results.find(r=>r.id===c.id&&r.variant==='candidate');return{id:c.id,bothCompleted:a.status==='completed'&&b.status==='completed',canonicalStateEqual:a.canonicalStateSha256===b.canonicalStateSha256,rootEqual:a.rootSha256===b.rootSha256,speedRatio:a.elapsedMs/b.elapsedMs,baseline:a.diagnostics,candidate:b.diagnostics};});
writeFileSync(join(out,'report.json'),JSON.stringify({results,pairs},null,2));if(results.some(r=>r.status!=='completed')||pairs.slice(0,3).some(r=>!r.canonicalStateEqual||!r.rootEqual))process.exitCode=1;

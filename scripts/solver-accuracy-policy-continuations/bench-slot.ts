import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {evaluateRiver} from '../solver-accuracy-rules-replay/reference';
import {CompactProfile} from './profile';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite compact benchmark');mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen compact source drift '+p);if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Frozen case drift');const c=read(join(protocol,'cases.json'))[slot];if(!c)throw Error('Invalid slot');let row:any;const started=performance.now();
try{const compiled=compileGeneralPosition(c.position),budget={seed:c.seed,maxMs:5000,maxUpdates:100000,maxInformationSets:250000},solver=c.method==='v6'?new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation):new CompactProfile(compiled,c.method,budget,1);while(solver.step()){}const diagnostics=structuredClone(solver.diagnostics()),trainingMs=performance.now()-started,root=solver.rootPolicies();
 if(c.fixture){const f=c.fixture,evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,250000),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a:number,b:number)=>a+b,0);row={id:c.id,method:c.method,status:'evaluated',grade:evaluation.gains.every(v=>v<=.01*scale),scale,evaluation,diagnostics,trainingMs,root};}
 else row={id:c.id,method:c.method,status:'execution-only',grade:null,diagnostics,trainingMs,root};row.memory=process.memoryUsage();
}catch(error){row={id:c.id,method:c.method,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
row.elapsedMs=performance.now()-started;row.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(row,null,2));console.log(JSON.stringify({...row,root:undefined}));if(row.status==='execution-failure')process.exitCode=1;

// Compare every committed table, not just root frequencies or a proxy metric.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {GeneralSolver as Baseline} from '../../output/solver-accuracy-next/pilot-v1/source/src/solver/general-solver';
import {compileGeneralPosition,type GeneralPositionRequest} from '../../src/solver/general-position';
const target=process.argv[2];if(existsSync(target))throw Error('Never overwrite equivalence evidence');
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const frozen=JSON.parse(readFileSync('output/solver-accuracy-next/pilot-v1/manifest.json','utf8'));
for(const [p,h]of Object.entries(frozen.sourceHashes))if(sha('output/solver-accuracy-next/pilot-v1/source/'+p)!==h)throw Error('Baseline drift');
const cases:[GeneralPositionRequest,number][]=[];
for(const street of ['flop','turn','river','preflop'] as const)cases.push([{street,stacks:street==='preflop'?[40,40]:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:['Qd','8h','4c','2s','3d'].slice(0,{preflop:0,flop:3,turn:4,river:5}[street]),actions:[],ranges:['AsAd:0.7,JsJd:0.4','KsKd:0.6,AsKh:0.5'],objective:'chip-ev',payouts:[100,0]},street==='preflop'?128:8]);
const results=[];
for(const [position,passes]of cases){const c=compileGeneralPosition(position),solvers=[Baseline,GeneralSolver].map(S=>{const start=performance.now(),solver=new S(c.model,c.priors,{seed:7951,maxUpdates:passes,maxMs:120000,maxInformationSets:250000},c.valuation);while(solver.step()){}return{solver,elapsedMs:performance.now()-start};});
 const [a,b]=solvers.map(x=>(x.solver as any).vector);if(!a||!b||a.passes!==passes||b.passes!==passes)throw Error('Incomplete comparison');let rows=0,scalars=0;
 const digest=(v:any)=>{const hash=createHash('sha256');for(const [history,node]of [...v.history.entries()].sort(([a],[b])=>a.localeCompare(b)) as any[]){hash.update(history);hash.update(JSON.stringify(node.actions));for(const [board,t]of [...node.tables.entries()].sort(([a],[b])=>a.localeCompare(b)) as any[]){hash.update(board);for(const f of ['regrets','sums']){hash.update(Buffer.from(t[f].buffer,t[f].byteOffset,t[f].byteLength));scalars+=t[f].length;}hash.update(JSON.stringify([t.visits,t.lastRound,t.covered]));rows+=t.count;}}return hash.digest('hex');};
 const hashes=solvers.map(x=>digest((x.solver as any).vector));if(hashes[0]!==hashes[1])throw Error('Committed operator differs: '+position.street);
 if(JSON.stringify(solvers[0].solver.rootPolicies())!==JSON.stringify(solvers[1].solver.rootPolicies()))throw Error('Root output differs');
 results.push({street:position.street,passes,traversal:solvers[1].solver.diagnostics().traversal,tableRowsCompared:rows/2,scalarsCompared:scalars/2,sha256:hashes[0],elapsedMs:solvers.map(s=>s.elapsedMs)});
}
writeFileSync(target,JSON.stringify({status:'passed',candidateSourceSha256:sha('src/solver/range-profile.ts'),baselineSourceSha256:sha('output/solver-accuracy-next/pilot-v1/source/src/solver/range-profile.ts'),results,boundary:'Bitwise equal committed regret/average state at matched updates on four controls, including public-action sampling. Not a universal floating-point or strategy-quality proof.'},null,2));console.log(JSON.stringify(results));

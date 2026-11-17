import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {evaluateRiver,type Fixture} from './reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite longer curves');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),f:Fixture=JSON.parse(readFileSync('output/solver-accuracy-broad/fresh-v5-v1/cases.json','utf8')).find((f:Fixture)=>f.id==='fresh-open-3way-icm');
writeFileSync(join(out,'protocol.json'),JSON.stringify({frozenAt:new Date().toISOString(),case:f,seeds:[83117,94723],seconds:[15,60],maxUpdates:1000000,maxInformationSets:250000,sourceHashes:Object.fromEntries(['src/solver/general-solver.ts','src/solver/external-cfr.ts','src/solver/chance-cfr.ts','src/solver/outcome-cfr.ts'].map(p=>[p,sha(p)])),boundary:'Newly exposed three-player ICM failure; offline development curves, not fresh acceptance. Five-second default unchanged; additional work is no convergence guarantee.'},null,2));
const results=[];
for(const seconds of [15,60])for(const seed of [83117,94723]){const start=performance.now();let result:any;try{
 const c=compileGeneralPosition({street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}),solver=new GeneralSolver(c.model,c.priors,{seed,maxMs:1000*seconds,maxUpdates:1000000,maxInformationSets:250000},c.valuation);while(solver.step()){}
 const trainingMs=performance.now()-start,diagnostics=solver.diagnostics(),profile:any[]=[],evaluation=evaluateRiver(f,(s,h,a)=>{const row=solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a);profile.push({actor:s.actor,cards:h.cards,board:f.board,history:s.history,...row});return row.frequencies;},250000),gateScale=f.payouts.reduce((a,b)=>a+b,0);
 result={id:f.id,seconds,seed,status:'evaluated',diagnostics,trainingMs,evaluation,gateScale,grade:evaluation.gains.every(v=>v<=.01*gateScale),profile};
 }catch(error){result={id:f.id,seconds,seed,status:'execution-failure',grade:null,error:String(error)};}results.push(result);writeFileSync(join(out,f.id+'-s'+seconds+'-seed'+seed+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({id:f.id,seconds,seed,status:result.status,grade:result.grade,gains:result.evaluation?.gains,updates:result.diagnostics?.updates,error:result.error}));}
writeFileSync(join(out,'report.json'),JSON.stringify({results:results.map(({profile,...r})=>r)},null,2));

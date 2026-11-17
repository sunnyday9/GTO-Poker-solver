import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
const output=resolve(process.argv[2]??'output/texas-repair/development-v1');if(existsSync(output))throw Error('Do not overwrite development outcomes');mkdirSync(output,{recursive:true});
const referencePath=resolve('output/texas-solver-benchmark/evaluator-cache-prototype/source/scripts/texas-benchmark/finite.ts');
const{evaluate}=await import(pathToFileURL(referencePath).href);
const directory='output/texas-solver-benchmark/battery-v2',cases=JSON.parse(readFileSync(join(directory,'cases.json'),'utf8'));
const rows=[];
for(const id of ['flop-dry-weighted-mixed-behind1-reversed','turn-dry-ordinary-range-behind1-original'])for(const cap of [60000,250000]){
 const c=cases.find((v:any)=>v.id===id),solver=new GeneralSolver(c.model,c.decodedRanges.map((r:any[])=>r.map(h=>({...h,cards:h.cards.map(card)}))),{seed:1009,maxMs:5000,maxUpdates:100000,maxInformationSets:cap});while(solver.step()){}
 const diagnostics=solver.diagnostics(),game={pot:4,behind:c.behind,bigBlind:2,ranges:c.decodedRanges,root:{board:c.position.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};
 const evaluation=evaluate(game,(s:any,h:any,a:string[])=>solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,a).frequencies);
 const row={id,cap,diagnostics,evaluation};rows.push(row);writeFileSync(join(output,'progress.json'),JSON.stringify(rows,null,2));console.log(JSON.stringify(row));
}
writeFileSync(join(output,'report.json'),JSON.stringify({purpose:'Development diagnostics on previously exposed cases; not a fresh holdout.',referenceEvaluator:referencePath,rows},null,2));

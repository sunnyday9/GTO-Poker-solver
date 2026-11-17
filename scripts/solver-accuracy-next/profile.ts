// Profiling only: immutable baseline source, fixed target-pass count, no grade.
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const protocol=resolve(process.argv[2]),updates=Number(process.argv[3]??64);
const {GeneralSolver}=await import(pathToFileURL(join(protocol,'source/src/solver/general-solver.ts')).href);
const {card}=await import(pathToFileURL(join(protocol,'source/src/solver/cards.ts')).href);
const c=JSON.parse(readFileSync(join(protocol,'cases.json'),'utf8')).find((c:any)=>c.id==='fresh-flop-queen-dry-asymmetric');
const solver=new GeneralSolver(c.model,c.priors.map((r:any[])=>r.map(h=>({...h,cards:h.cards.map(card)}))),{seed:7951,maxMs:120000,maxUpdates:updates,maxInformationSets:250000});
while(solver.step()){}
console.log(JSON.stringify({diagnostics:solver.diagnostics(),storage:(solver as any).vector?.storage,resources:process.resourceUsage()}));

import { readFileSync } from 'node:fs';
import { compileGeneralPosition } from './general-position';
import { GeneralSolver } from './general-solver';
const path=process.argv[2];if(!path)throw new Error('Usage: node --import tsx src/solver/general-cli.ts position.json');
const input=JSON.parse(readFileSync(path,'utf8')),compiled=compileGeneralPosition(input.position??input),solver=new GeneralSolver(compiled.model,compiled.priors,input.budget??{},compiled.valuation);
while(solver.step()){}console.log(JSON.stringify({diagnostics:solver.diagnostics(),position:{actor:compiled.model.actor,pot:compiled.pot,remaining:compiled.remaining,history:compiled.model.data.history},rows:solver.rootPolicies()},null,2));

import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card,cardText} from '../../src/solver/cards';
import {evaluate} from '../texas-benchmark/finite';
const output=resolve(process.argv[2]??'output/texas-repair/baseline-repro.json');if(existsSync(output))throw Error('Do not overwrite a reproduction');
const c=compileGeneralPosition({street:'flop',stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:['Kd','7c','2h'],actions:[],ranges:['QcQd','AcAd'],objective:'chip-ev',payouts:[100,0]});
const solver=new GeneralSolver(c.model,c.priors,{seed:41,maxUpdates:1000,maxMs:5000,maxInformationSets:60000});while(solver.step()){}
const game={pot:4,behind:1,bigBlind:2,ranges:c.priors.map(r=>r.map(h=>({cards:h.cards.map(cardText),weight:h.weight}))),root:{board:c.model.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};
const result=evaluate(game,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,a).frequencies),passed=result.normalizedGains.every(g=>g<=.01);
mkdirSync(dirname(output),{recursive:true});const report={command:'node --import tsx scripts/texas-repair/repro.ts <fresh-output.json>',diagnosticBudget:{updates:1000,milliseconds:5000},diagnostics:solver.diagnostics(),result,passed};writeFileSync(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!passed)process.exitCode=1;

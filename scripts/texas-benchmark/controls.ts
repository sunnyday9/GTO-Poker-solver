import {readFileSync,writeFileSync} from 'node:fs';
import {actions,evaluate,importNative,observation,row} from './finite';
import type {Game,Policy} from './finite';
const root={board:['Kd','7c','2h','Ts','3d'],actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:['0:call','1:check','/','1:check','0:check','/','1:check','0:check','/'],folded:null,terminal:false};
const game:Game={pot:4,behind:1,bigBlind:2,ranges:[[{cards:['Qc','Qd'],weight:1}],[{cards:['Ac','Ad'],weight:1}]],root};
const weak:Policy=(_s,_h,a)=>a.map(v=>Number(v===(a.includes('check')?'check':'call')));
const perfect:Policy=(s,_h,a)=>a.map(v=>Number(v===(a.includes('check')?(s.actor===1?'r:1':'check'):(s.actor===1?'call':'fold'))));
const a=evaluate(game,weak),b=evaluate(game,perfect);
function close(actual:number,expected:number){if(Math.abs(actual-expected)>1e-10)throw Error('Literal control mismatch '+actual+' vs '+expected);}
close(a.value[0],-2);close(a.gains[0],0);close(a.gains[1],1);close(a.exploitability,.5);close(b.exploitability,0);
const tie=evaluate({...game,root:{...root,board:['Ah','Kh','Qh','Jh','Th']}},weak);close(tie.value[0],0);close(tie.exploitability,0);
let malformed=0;for(const r of [[.2,.2],[-.1,1.1],[NaN,0],[1]])try{row(r,2);}catch{malformed++;}if(malformed!==4)throw Error('Malformed policy controls failed');
const native=JSON.parse(readFileSync('output/texas-solver-benchmark/controls/known-winner-class/strategy.json','utf8'));
const imported=importNative(game,native);if(imported.incompatible.length||imported.actionNodes!==4)throw Error('Native control tree mismatch');
const external=evaluate(game,imported.policy);if(external.exploitabilityPercentPot>.0011||Math.abs(external.value[0]+2)>.001)throw Error('Actual TexasSolver control disagrees with known winner');
// Full-turn independent information-respecting evaluation of the actual export.
const turnGame={...game,root:{...root,board:root.board.slice(0,4),history:root.history.slice(0,6)}};
const turn=importNative(turnGame,JSON.parse(readFileSync('output/texas-solver-benchmark/controls/turn-layout/strategy.json','utf8')));
if(turn.incompatible.length||turn.chanceNodes!==1||turn.actionNodes!==196)throw Error('Native turn coverage mismatch '+JSON.stringify({chance:turn.chanceNodes,action:turn.actionNodes}));
const turnEvaluation=evaluate(turnGame,turn.policy);
// Mutation must be rejected, including a missing counterfactual continuation.
const missing=structuredClone(native);delete missing.childrens.CHECK.childrens['BET 1.000000'];let rejected=false;try{importNative(game,missing);}catch{rejected=true;}if(!rejected)throw Error('Missing subtree was accepted');
// Pool hidden opponent hands before selecting a responding action. QQ cannot
// fold only against AA and call only against JJ when those hands are hidden.
const pooledGame:Game={...game,ranges:[[{cards:['Qc','Qd'],weight:1}],[{cards:['Ac','Ad'],weight:.75},{cards:['Jc','Jd'],weight:.25}]]};
const pooledPolicy:Policy=(s,_h,legal)=>legal.map(a=>Number(a===(legal.includes('check')?(s.actor===1?'r:1':'check'):'call')));
const pooling=evaluate(pooledGame,pooledPolicy);close(pooling.value[0],-1.5);close(pooling.bestResponse[0],-1.5);close(pooling.gains[0],0);
const observations=new Set<string>();evaluate(game,(s,h,legal)=>{observations.add(observation(s)+h.cards.join(''));return perfect(s,h,legal);});
const flopGame={...game,root:{...root,board:root.board.slice(0,3),history:root.history.slice(0,3)}};
const flop=importNative(flopGame,JSON.parse(readFileSync('output/texas-solver-benchmark/battery-v1/strategy-flop-dry-single-class-behind1-original.json','utf8')));if(flop.incompatible.length||flop.actionNodes!==9608)throw Error('Flop scaffold conformance failure');
const illegalTerminal=structuredClone(native);illegalTerminal.childrens['BET 1.000000'].childrens={CALL:{node_type:'action_node',actions:['CHECK']}};let terminalRejected=false;try{importNative(game,illegalTerminal);}catch{terminalRejected=true;}if(!terminalRejected)throw Error('Illegal terminal decision accepted');
const result={schema:'texas-benchmark-independent-controls.v2',literalWeak:a,literalPerfect:b,royalBoard:tie,pooling,malformedRejected:malformed,missingSubtreeRejected:rejected,illegalTerminalDecisionRejected:terminalRejected,nativeRiver:{nodes:imported.actionNodes,evaluation:external},nativeTurn:{nodes:turn.actionNodes,evaluation:turnEvaluation},nativeFlop:{nodes:flop.actionNodes,chanceNodes:flop.chanceNodes},observationCount:observations.size,actions:actions(game,root)};
writeFileSync('output/texas-solver-benchmark/controls/conformance-v2.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));

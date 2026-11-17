import {start,defaults,current,stateOf,act,actorQuery} from '../src/practice/session';
import {computePolicy} from '../src/practice/policy';
import {MultiStreetDecisionSolver,initialPriors} from '../src/solver/session-solver';
import {Random} from '../src/solver/game';
import {card} from '../src/solver/cards';
import {writeFileSync} from 'node:fs';
let s=start({...defaults(),ante:0,objective:'chip-ev'},new Random(31),400);
s=act(s,'r:150'); // Six-handed UTG opens 3 BB; next actor faces the open.
const q=actorQuery(s);q.own=['7s','2h'].map(card);
const priors=initialPriors(6);priors[q.model.actor]=[{cards:q.own,weight:1}];
const solver=new MultiStreetDecisionSolver(q.model,priors,{seed:400,passes:32,evaluationSamples:2,secondsPerDecision:1,raiseCap:1,maxNodes:12000});solver.step();
const root=solver.representatives.values().next().value!;
const raise=root.actions().find(a=>a.startsWith('r:'))!;
const child=root.child(raise);
const horizon={rootActor:root.player,rootActions:root.actions(),threeBet:raise,nextActor:child.player,legalResponses:child.state.actions(),simulatedResponses:child.actions(),canFourBetByRules:child.state.canRaise};
const samples=[];
for(const hand of [['7s','2h'],['As','Ad']])for(const seed of [41,42,43,44]){
 const r=computePolicy({...q,own:hand.map(card),seed},32,1000);
 samples.push({hand:hand.join(''),seed,action:r.action,raiseProbability:r.record.distribution.filter(a=>a.id.startsWith('r:')).reduce((n,a)=>n+a.frequency,0),distribution:r.record.distribution,passes:r.record.passes,fallback:r.record.fallback,episodes:r.record.episodes});
}
const report={scenario:'6 seats, 40 BB stacks, no ante, UTG opens to 3 BB, next seat decision; uniform opponent ranges; diagnostic only, no GTO reference',horizon,samples};
writeFileSync('output/playwright/practice-threebet-diagnosis.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
if(horizon.canFourBetByRules&&!horizon.simulatedResponses.some(a=>a.startsWith('r:')))console.log('CONFIRMED: legal four-bets omitted after simulated three-bet.');

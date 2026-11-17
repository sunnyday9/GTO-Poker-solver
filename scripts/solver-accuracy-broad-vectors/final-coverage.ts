import {Deal,HoldemState} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {card} from '../../src/solver/cards';
import type {compileGeneralPosition} from '../../src/solver/general-position';
interface Policy{policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):{frequencies:number[];covered:boolean}}
/** Read-only final-policy diagnostic. Physical uniform ALL deals only; no
 * independent-payoff or equilibrium claim. Own/private cards never enter
 * another player's query, and future public cards remain hidden. */
export function finalCoverage(compiled:ReturnType<typeof compileGeneralPosition>,policy:Policy,samples=512,seed=350123){
 const model=compiled.model,known=model.board.map(card),n=model.config.stacks.length,all=52-known.length,expected=all*(all-1)/2;
 if(!Number.isSafeInteger(samples)||samples<1||compiled.priors.some(r=>r.length!==expected||new Set(r.map(h=>[...h.cards].sort((a,b)=>a-b).join(','))).size!==expected||r.some(h=>h.cards.length!==2||new Set(h.cards).size!==2||h.cards.some(c=>!Number.isInteger(c)||c<0||c>=52||known.includes(c))||!Number.isFinite(h.weight)||h.weight<=0||Math.abs(h.weight/r[0].weight-1)>1e-12)))throw Error('Final coverage requires full uniform board-compatible ALL priors.');
 const streets=Array.from({length:4},()=>({decisions:0,untrained:0}));let rootUntrained=0,anyUntrained=0,anyContinuationUntrained=0,terminal=0,truncated=0,totalDecisions=0;
 const deals=new Random(seed);
 for(let sample=0;sample<samples;sample++){
  const deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c)),count=2*n+5-known.length;
  for(let i=0;i<count;i++){const j=i+deals.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
  const holes=Array.from({length:n},(_,p)=>deck.slice(2*p,2*p+2)),board=[...known,...deck.slice(2*n,count)],rng=new Random((seed^0x9e3779b9^sample)>>>0);let state=new HoldemState(model.config,new Deal(holes,board,false),model.data),unknown=false,continuationUnknown=false,steps=0;
  while(state.player>=0&&steps<128){const root=steps===0,actions=[...state.actions()];if(root&&!actions.includes(model.recordedAction)){state.child(model.recordedAction);actions.push(model.recordedAction);}
   const row=policy.policyAt(state.player,holes[state.player],state.deal.visibleBoard(state.data.street),state.data.history,actions);if(row.frequencies.length!==actions.length||row.frequencies.some(v=>!Number.isFinite(v)||v<0)||Math.abs(row.frequencies.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('Invalid final policy.');
   streets[state.data.street].decisions++;totalDecisions++;if(!row.covered){streets[state.data.street].untrained++;unknown=true;if(root)rootUntrained++;else continuationUnknown=true;}
   state=state.child(actions[rng.choose(row.frequencies)]);steps++;
  }
  if(state.player<0)terminal++;else truncated++;anyUntrained+=Number(unknown);anyContinuationUntrained+=Number(continuationUnknown);
 }
 return{samples,seed,rootUntrained,anyUntrained,anyContinuationUntrained,terminal,truncated,totalDecisions,streets,rootUntrainedFraction:rootUntrained/samples,trajectoryWithUntrainedFraction:anyUntrained/samples,trajectoryWithUntrainedContinuationFraction:anyContinuationUntrained/samples,decisionWeightedUntrainedFraction:streets.reduce((s,r)=>s+r.untrained,0)/totalDecisions,boundary:'Independent fresh uniform physical deals under this final frozen policy, declared action tree, no training updates or importance sampler reused. Coverage diagnostic only; self-play may avoid poorly covered branches. No exploitability, payoff validation or whole-hand re-solving claim.'};
}

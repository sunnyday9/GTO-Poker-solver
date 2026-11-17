import {Random} from '../../src/solver/game';
import {card,cardText} from '../../src/solver/cards';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {allCases as inheritedCases} from '../solver-accuracy-branch-sampling/cases';
import type {Fixture} from '../solver-accuracy-contested-betting/reference';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import type {TicketRanges} from '../solver-accuracy-variance-baselines/weighted-deals';
export function allCases(){
 const inherited=inheritedCases().map(c=>({...c,cohort:c.fixture?'earlier-cold-regression':'exposed-broad'}));
 const board=['Qs','9h','6d','4c','2s'],fixed=[['Ac','Ad'],['Jh','Jd']],excluded=new Set([...board,...fixed.flat()].map(card)),available=Array.from({length:52},(_,i)=>i).filter(c=>!excluded.has(c)),combos:number[][]=[];
 for(let a=0;a<available.length;a++)for(let b=a+1;b<available.length;b++)combos.push([available[a],available[b]]);
 const rng=new Random(194601);for(let i=combos.length-1;i>0;i--){const j=rng.integer(i+1);[combos[i],combos[j]]=[combos[j],combos[i]];}
 const ranges:Fixture['ranges']=[combos.slice(0,65).map((cards,i)=>({cards:cards.map(cardText),weight:(1+(3*i)%7)/7})),...fixed.map(cards=>[{cards,weight:1}])];
 const tickets:TicketRanges=ranges.map(r=>r.map(h=>({cards:h.cards.map(card),tickets:Math.round(h.weight*7)})));
 const fresh=['chip-ev','icm'].map(objective=>{
  const id='fresh-root65-three-river-'+objective,fixture:Fixture={id,stacks:[5,7,6],button:2,smallBlind:1,bigBlind:2,ante:0,board,prefix:[],ranges,objective:objective as'chip-ev'|'icm',payouts:objective==='icm'?[100,60,20]:[],bettingRules:CURRENT_BETTING_RULES};
  const position:GeneralPositionRequest={street:'river',stacks:fixture.stacks,button:fixture.button,smallBlind:1,bigBlind:2,ante:0,board,actions:[],ranges:ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:fixture.objective,payouts:fixture.payouts,bettingRules:CURRENT_BETTING_RULES};
  return{id,position,tickets,fixture,cohort:'fresh-finite-acceptance',seed:194621};
 });return[...inherited,...fresh];
}

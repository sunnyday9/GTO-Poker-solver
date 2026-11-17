import {describe,it,expect} from 'vitest';
import {canonicalBoard,card} from '../src/solver/cards';
import {GeneralSolver,generalInformationKey} from '../src/solver/general-solver';
import {compileGeneralPosition,type GeneralPositionRequest} from '../src/solver/general-position';

const permutations=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const board=['9c','6h','2d','Qs','3c'];
const permute=(p:number[],cards=board)=>[...p.map(i=>cards[i]),...cards.slice(3)];
describe('simultaneously revealed flop symmetry',()=>{
 it('merges exactly the six flop orders while retaining private cards, later reveal order and history',()=>{
  const own=['As','Ad'].map(card),cards=board.map(card),history=['call','check','check'];
  for(const size of [3,4,5]){
   const key=generalInformationKey(1,own,cards.slice(0,size),history);
   for(const p of permutations)expect(generalInformationKey(1,[...own].reverse(),permute(p).slice(0,size).map(card),history)).toBe(key);
  }
  const key=generalInformationKey(1,own,cards,history);
  for(const [p,h,b,a] of [[0,own,cards,history],[1,['Ks','Kd'].map(card),cards,history],[1,own,[...cards.slice(0,3),cards[4],cards[3]],history],[1,own,cards,[...history,'check']]] as const)expect(generalInformationKey(p,h,b,a)).not.toBe(key);
  const input=[...cards];expect(canonicalBoard(input)).toEqual([...cards.slice(0,3)].sort((a,b)=>a-b).concat(cards.slice(3)));expect(input).toEqual(cards);
 });
 it('produces identical fixed-update strategies for every input flop order in range-vector and private-deal traversals',()=>{
  for(const players of [2,3])for(const street of ['flop','river'] as const){
   const results=permutations.map(p=>{
    const request:GeneralPositionRequest={street,stacks:Array.from({length:players},(_,i)=>4+i),button:players-1,smallBlind:1,bigBlind:2,ante:0,board:permute(p).slice(0,street==='flop'?3:5),actions:[],ranges:['AsAd:0.7,8c8d:0.3','KsKd:0.4,AsKh:0.6','JsJd:0.6,7c7d:0.4'].slice(0,players),objective:'chip-ev',payouts:[100,60,30].slice(0,players)};
    const c=compileGeneralPosition(request),s=new GeneralSolver(c.model,c.priors,{seed:881,maxUpdates:64,maxMs:30000,maxInformationSets:250000},c.valuation);while(s.step()){}
    expect(s.diagnostics().phase).toBe('update-budget');
    const queried=permutations.map(q=>s.policyAt(c.model.actor,c.priors[c.model.actor][0].cards,permute(q).slice(0,request.board.length).map(card),c.model.data.history,s.rootActions()));
    for(const row of queried)expect(row).toEqual(queried[0]);expect(queried[0].covered).toBe(true);
    return {rows:s.rootPolicies(),updates:s.diagnostics().updates,sets:s.diagnostics().informationSets};
   });
   for(const result of results)expect(result).toEqual(results[0]);
  }
 },60000);
});

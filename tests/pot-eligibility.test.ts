import {describe,it,expect} from 'vitest';
import {Deal,HoldemState} from '../src/solver/holdem';
import {card} from '../src/solver/cards';

const holes=[['As','Kd'],['Ah','Ks'],['Ad','Kh'],['2s','3s'],['4s','5s']],board=['Qc','Jc','Tc','4h','5h'];
function showdown(button=2,shortsFold=true,firstStack=6,initialPot=0){
 const shift=button-2,rotate=<T>(items:T[])=>items.map((_,p)=>items[(p-shift+5)%5]),config={stacks:rotate([firstStack,6,6,shortsFold?100:1,shortsFold?100:2]),button,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null};
 const deal=new Deal(rotate(holes).map(h=>h.map(card)),board.map(card),false);let state=HoldemState.initial(config,deal);
 for(const action of ['r:'+firstStack,'call','call',...(shortsFold?['fold','fold']:[])])state=state.child(action);
 return{state:new HoldemState(state.config,deal,state.data,initialPot),rotate};
}
describe('pots follow eligibility before showdown',()=>{
 it('splits the single21chip pot equally when folded blinds do not change entitlement',()=>{
  for(let button=0;button<5;button++){
   const {state,rotate}=showdown(button),result=state.settle();expect(result.stacks).toEqual(rotate([7,7,7,99,98]));
   expect(result.pots).toHaveLength(1);expect(result.pots[0].amount).toBe(21);expect(result.pots[0].contributors).toHaveLength(5);expect(result.pots[0].eligible).toHaveLength(3);
  }
 });
 it('keeps genuine main/side pots separate even when the same players win them all',()=>{
  for(let button=0;button<5;button++){
   const {state,rotate}=showdown(button,false),result=state.settle();expect(result.stacks).toEqual(rotate([8,7,6,0,0]));
   expect(result.pots.map(p=>p.amount)).toEqual([5,4,12]);expect(result.pots.map(p=>p.eligible.length)).toEqual([5,4,3]);
  }
 });
 it('keeps uncalled refunds separate and includes the existing dead pot once',()=>{
  const refunded=showdown(2,true,10).state.settle();expect(refunded.stacks).toEqual([11,7,7,99,98]);expect(refunded.pots.map(p=>[p.amount,p.refund])).toEqual([[21,false],[4,true]]);
  const dead=showdown(2,true,6,3).state.settle();expect(dead.stacks).toEqual([8,8,8,99,98]);expect(dead.pots.map(p=>p.amount)).toEqual([24]);
 });
});

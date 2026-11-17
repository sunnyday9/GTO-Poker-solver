import {describe,it,expect} from 'vitest';
import {Deal,HoldemState} from '../src/solver/holdem';
import {card} from '../src/solver/cards';
function flop(stacks:number[]){const config={stacks,button:stacks.length-1,smallBlind:50,bigBlind:100,ante:0,betSizes:[.5,1],maxAggressions:null},holes=['AsAd','KsKd','QsQd','JsJd','TsTd','9s9d'].slice(0,stacks.length).map(h=>h.match(/../g)!.map(card));let s=HoldemState.initial(config,new Deal(holes,['2c','3d','4h','5s','6c'].map(card),false));while(s.data.street===0)s=s.child(s.callCost?'call':'check');return s;}
describe('TDA-style short opening all-ins',()=>{
 it('does not reopen a prior check, while leaving an unacted player a full legal raise',()=>{
  let s=flop([1000,1000,119,1000]);for(const a of ['check','check','r:19'])s=s.child(a);
  expect(s.player).toBe(3);expect(s.canRaise).toBe(true);expect(()=>s.child('r:119')).not.toThrow();
  s=s.child('call');expect(s.player).toBe(0);expect(s.callCost).toBe(19);expect(s.canRaise).toBe(false);expect(()=>s.child('r:119')).toThrow('Illegal');
 });
 it('keeps both a checker and an intervening19caller closed when short all-ins total only38',()=>{
  let s=flop([1000,119,1000,138,1000,1000]);for(const a of ['check','r:19','call','r:38','call','call'])s=s.child(a);
  expect(s.player).toBe(0);expect(s.canRaise).toBe(false);s=s.child('call');expect(s.player).toBe(2);expect(s.callCost).toBe(19);expect(s.canRaise).toBe(false);
 });
 it('reopens a checker at cumulative100 without reopening a player who already called19',()=>{
  let s=flop([1000,119,1000,200,1000,1000]);for(const a of ['check','r:19','call','r:100','call','call'])s=s.child(a);
  expect(s.player).toBe(0);expect(s.canRaise).toBe(true);expect(()=>s.child('r:200')).not.toThrow();s=s.child('call');expect(s.player).toBe(2);expect(s.callCost).toBe(81);expect(s.canRaise).toBe(false);
 });
});

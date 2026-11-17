import {describe,it,expect} from 'vitest';
import {evaluateRiver,root,legal,child,settlement,type Fixture} from '../scripts/solver-accuracy-next/river-reference';
import {evaluate} from '../scripts/texas-benchmark/finite';
import {compileGeneralPosition} from '../src/solver/general-position';

const base=():Fixture=>({id:'review',stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:['Qd','8h','4c','2s','3d'],prefix:[],ranges:[[{cards:['As','Ad'],weight:1},{cards:['Js','Jd'],weight:.5}],[{cards:['Ks','Kd'],weight:.7},{cards:['7s','6s'],weight:1}]],objective:'chip-ev',payouts:[100,0]});
describe('independent river measurement extension',()=>{
 it('reproduces the previous independent evaluator values and information-respecting best responses',()=>{
  const f=base(),s=root(f),policy=(_s:unknown,_h:unknown,a:string[])=>a.map((_,i)=>2*(i+1)/(a.length*(a.length+1)));
  const result=evaluateRiver(f,policy),old=evaluate({pot:4,behind:1,bigBlind:2,ranges:f.ranges,root:{board:f.board,actor:s.actor,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:s.history,folded:null,terminal:false}},policy);
  for(const key of ['value','bestResponse','gains'] as const)result[key].forEach((v,p)=>expect(v).toBeCloseTo(old[key][p],12));
 });
 it('compiles public accounting independently across buttons, antes, unequal stacks and off-menu prefixes',()=>{
  for(const players of [2,3,6,9])for(const button of [0,players-1])for(const ante of [0,1]){
   const f={...base(),stacks:Array.from({length:players},(_,p)=>12+p),button,ante,ranges:Array(players).fill(base().ranges[0]),prefix:[]};
   const r=root(f),c=compileGeneralPosition({street:'river',stacks:f.stacks,button,smallBlind:1,bigBlind:2,ante,board:f.board,actions:[],ranges:Array(players).fill('AsAd'),objective:'chip-ev',payouts:Array(players).fill(0)}).model;
   expect([r.actor,r.street,r.left,r.paid,r.bets,r.pending,r.acted,r.current,r.raise,r.history]).toEqual([c.actor,c.data.street,c.data.remaining,c.data.committed,c.data.roundBets,c.data.pending,c.data.lastActedAt,c.data.currentBet,c.data.lastFullRaise,c.data.history]);
  }
  const f={...base(),stacks:[30,40],prefix:['r:7','call','check','check','check','check','r:9']},r=root(f);
  const c=compileGeneralPosition({street:'river',stacks:f.stacks,button:0,smallBlind:1,bigBlind:2,ante:0,board:f.board,actions:f.prefix,ranges:['AsAd','KsKd'],objective:'chip-ev',payouts:[100,0]}).model;
  expect(r.history).toEqual(c.data.history);expect(r.paid).toEqual(c.data.committed);expect(legal(f,r)).toContain('r:23');
 });
 it('settles a literal three-way main/side-pot with separate winners and an unmatched refund',()=>{
  const f={...base(),stacks:[10,20,30],button:0,board:['2c','5d','8h','Js','9d']},s={...root(f),actor:-1,left:[0,0,5],paid:[10,20,25],folded:[false,false,false]};
  expect(settlement(f,s,[['As','Ad'],['Ks','Kd'],['Qs','Qd']])).toEqual([30,20,10]);
 });
 it('measures unilateral gains in prize units without dividing by the chip pot',()=>{
  const f={...base(),objective:'icm' as const,payouts:[100,40]};const result=evaluateRiver(f,(_s,_h,a)=>a.map(()=>1/a.length));
  const chip=evaluateRiver({...f,objective:'chip-ev'},(_s,_h,a)=>a.map(()=>1/a.length));
  result.gains.forEach((v,p)=>expect(v).toBeCloseTo(chip.gains[p]*10,11));expect(result.unit).toBe('prize-units');
 });
});

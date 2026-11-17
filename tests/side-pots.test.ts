import { describe, expect, it } from 'vitest';
import { bountySettlement as result, bountyShowdown, settlePots } from '../src/tutorial/side-pots';
describe('Single-board educational pot validity',()=>{
 it('uses 13 distinct cards and ranks B > C > D > A',()=>{
  expect(new Set([...bountyShowdown.board,...bountyShowdown.players.flatMap(p=>p.hole)]).size).toBe(13);
  expect(result.ranks.B).toBeGreaterThan(result.ranks.C);expect(result.ranks.C).toBeGreaterThan(result.ranks.D);expect(result.ranks.D).toBeGreaterThan(result.ranks.A);
 });
 it('settles contribution tiers independently of the authored answer',()=>{
  expect(result.tiers).toEqual([
   {amount:20,contributors:['A','B','C','D'],eligible:['A','B','C','D'],winners:['B']},
   {amount:9,contributors:['B','C','D'],eligible:['B','C','D'],winners:['B']},
   {amount:8,contributors:['C','D'],eligible:['C','D'],winners:['C']},
  ]);
  expect(result.awards).toEqual({A:0,B:29,C:8,D:0});expect(result.total).toBe(37);
  expect(Object.values(result.awards).reduce((a,b)=>a+b,0)).toBe(result.total);
 });
 it('rejects the old B-main/C-side claim for the same live eligible pair',()=>{
  const old=settlePots(bountyShowdown.board,bountyShowdown.players.slice(0,3).map(p=>({...p,contribution:p.id==='A'?5:12})));
  expect(old.tiers.map(t=>t.winners)).toEqual([['B'],['B']]);expect(old.awards).not.toEqual({A:0,B:15,C:14});
 });
 it('uses the same tied winners for both shared-eligibility pots',()=>{
  const tied=settlePots(['As','Kh','Qd','Jc','Ts'],[{id:'A',contribution:5,hole:['2c','3d']},{id:'B',contribution:12,hole:['4c','5d']},{id:'C',contribution:12,hole:['6c','7d']}]);
  expect(tied.tiers.map(t=>t.winners)).toEqual([['A','B','C'],['B','C']]);expect(tied.awards.B).toBe(12);expect(tied.awards.C).toBe(12);
 });
 it('retains folded money, excludes folded hands and returns unmatched excess',()=>{
  const settled=settlePots(bountyShowdown.board,bountyShowdown.players.map(p=>({...p,folded:p.id==='B',contribution:p.id==='D'?15:p.contribution})));
  expect(settled.tiers.every(t=>!t.eligible.includes('B'))).toBe(true);expect(settled.awards.C).toBe(37);expect(settled.returns.D).toBe(3);
  expect(Object.values(settled.awards).reduce((a,b)=>a+b,0)+Object.values(settled.returns).reduce((a,b)=>a+b,0)).toBe(settled.total);
 });
 it('rejects duplicate cards and nonfinite contributions',()=>{
  expect(()=>settlePots(bountyShowdown.board,bountyShowdown.players.map(p=>({...p,hole:p.id==='A'?['2c','4d']:p.hole})))).toThrow('Duplicate');
  expect(()=>settlePots(bountyShowdown.board,bountyShowdown.players.map(p=>({...p,contribution:NaN})))).toThrow();
 });
});

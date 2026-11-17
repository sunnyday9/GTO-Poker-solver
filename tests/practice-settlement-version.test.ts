import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {restore,current,resultOf,act} from '../src/practice/session';

const fixture=()=>JSON.parse(readFileSync('tests/fixtures/legacy-pot-tier-session.json','utf8'));
describe('practice settlement rule lineage',()=>{
 it('legally replays a v5 two-hand save without changing its completed awards or later starting stacks',()=>{
  const restored=restore(JSON.stringify(fixture()));
  expect(resultOf(restored.hands[0])!.stacks).toEqual([100,99,98,8,7,6]);
  expect(current(restored).config.stacks).toEqual([100,99,98,8,7,6]);
  expect(restored.hands[0].settlementRules).toBe('contribution-tiers-v1');
  expect(current(restored).settlementRules).toBe('eligible-pots-v2');
 });
 it('uses corrected settlement when an unfinished legacy hand continues, without a historical award to preserve',()=>{
  const old=fixture();old.hands=old.hands.slice(0,1);old.hands[0].moves=[];
  let restored=restore(JSON.stringify(old));expect(current(restored).settlementRules).toBe('eligible-pots-v2');
  for(const action of ['r:6','call','call','fold','fold','fold'])restored=act(restored,action);
  expect(restored.stacks).toEqual([100,99,98,7,7,7]);
  expect(resultOf(current(restore(JSON.stringify(restored))))!.stacks).toEqual(restored.stacks);
 });
 it('rejects unknown settlement rules instead of silently reinterpreting the save',()=>{
  const old=fixture();old.hands[0].settlementRules='unknown';expect(()=>restore(JSON.stringify(old))).toThrow('settlement');
 });
});

import { expect, it } from 'vitest';
import { act, current, defaults, start, stateOf } from '../src/practice/session';
import { presentAction } from '../src/practice/action-presentation';
import { Random } from '../src/solver/game';

it('distinguishes raise-to total from newly moved chips, without including the ante',()=>{
  let s=start({...defaults(),ante:5},new Random(10),41);
  // UTG/HJ/CO/button fold, then the small blind raises to 100 after already posting 25.
  for(let i=0;i<4;i++)s=act(s,'fold');
  expect(stateOf(current(s)).player).toBe(1);
  s=act(s,'r:100');
  expect(presentAction(current(s))).toEqual({actor:1,kind:'raise',paid:75,to:100,cursor:4});
  s=act(s,'call');
  expect(presentAction(current(s))).toMatchObject({actor:2,kind:'call',paid:50,to:100});
});

it('shows fold, check and postflop bet as distinct events across a street transition',()=>{
  let s=start(defaults(),new Random(11),41);
  s=act(s,'fold');expect(presentAction(current(s))).toMatchObject({kind:'fold',paid:0});
  while(stateOf(current(s)).data.street===0){const st=stateOf(current(s));s=act(s,st.callCost?'call':'check');}
  const check=presentAction(current(s));expect(check.kind).toBe('check');expect(check.paid).toBe(0);
  expect(stateOf(current(s),check.cursor).data.street).toBe(0);expect(stateOf(current(s)).data.street).toBe(1);
  s=act(s,'r:50');expect(presentAction(current(s))).toMatchObject({kind:'bet',paid:50,to:50});
});

it('uses the capped actual amount for an all-in call and excludes private cards',()=>{
  let s=start({...defaults(),ante:0,stacks:[2000,2000,2000,30,2000,2000]},new Random(5),41);
  s=act(s,'call');const cue=presentAction(current(s));
  expect(cue).toEqual({actor:3,kind:'all-in',paid:30,to:30,cursor:0});
  const other=structuredClone(current(s));other.holes.reverse();other.board.reverse();
  expect(presentAction(other)).toEqual(cue);
  expect(Object.keys(cue).sort()).toEqual(['actor','cursor','kind','paid','to']);
});

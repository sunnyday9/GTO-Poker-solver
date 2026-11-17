import { expect,it } from 'vitest';
import { act,current,defaults,start,stateOf } from '../src/practice/session';
import { Random } from '../src/solver/game';
import { completedComparisonQuery,prepareCompletedComparison } from '../src/practice/comparison-context';
it('reconstructs completed-human study input from the public prefix, ignoring future cards, belief and outcome',()=>{
 let session=start({...defaults(),hero:3},new Random(17),41);
 expect(completedComparisonQuery(session,1,0)).toBeUndefined();
 while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
 const changed=structuredClone(session),hand=current(changed);
 [hand.holes[0][0],hand.board[4]]=[hand.board[4],hand.holes[0][0]];
 changed.stacks=changed.stacks.map(()=>0);
 const query=completedComparisonQuery(session,1,0)!;
 expect(query.model.board).toEqual([]);expect(query.own).toEqual(current(session).holes[3]);
 expect(query.belief).toBeUndefined();expect(query.pending).toEqual([]);
 expect(completedComparisonQuery(changed,1,0)).toEqual(query);
 expect(completedComparisonQuery(session,1,1)).toBeUndefined();
 const later=current(session).moves.findIndex(m=>m.actor===3&&m.street===1);
 const flop=completedComparisonQuery(session,1,later)!;
 expect(flop.model.board).toHaveLength(3);
 expect(flop.pending).toHaveLength(later);
 expect(JSON.stringify(flop)).not.toContain('"holes"');
});
it('binds new study requests to their owned public decision and objective without enabling unsupported grades',async()=>{
 let session=start({...defaults(),hero:3},new Random(17),41);
 while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
 const changed=structuredClone(session),hand=current(changed);
 [hand.holes[0][0],hand.board[4]]=[hand.board[4],hand.holes[0][0]];
 const original=await prepareCompletedComparison(session,1,0);
 expect(await prepareCompletedComparison(changed,1,0)).toEqual(original);
 expect(original?.availability.available).toBe(false);
 expect(original?.request.unit).toBe('prize-units');
 changed.setup.objective='chip-ev';
 const chip=await prepareCompletedComparison(changed,1,0);
 expect(chip?.request.key).not.toBe(original?.request.key);expect(chip?.request.unit).toBe('BB');
 const originalSource=JSON.stringify(session);await prepareCompletedComparison(session,1,0);expect(JSON.stringify(session)).toBe(originalSource);
});

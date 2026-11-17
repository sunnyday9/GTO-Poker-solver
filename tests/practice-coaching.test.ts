import { expect, it } from 'vitest';
import { act, current, defaults, start, stateOf } from '../src/practice/session';
import { Random } from '../src/solver/game';
import { completedDecisionLesson } from '../src/practice/coaching';

function completed() {
 let session=start({...defaults(),hero:3},new Random(17),41);
 while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
 return session;
}
it('explains a completed human decision using its public prefix and opens relevant guided learning without grading',()=>{
 const session=completed(),lesson=completedDecisionLesson(session,1,0)!;
 expect(lesson.view).toMatchObject({actor:3,position:'UTG',pot:105,callCost:50,own:current(session).holes[3],board:[],objective:'icm'});
 expect(lesson.followUp).toMatchObject({unitId:'tournament-08',role:'guided'});
 expect(lesson.explanation.en).toMatch(/prize equity/);
 expect(lesson.view.legal).toMatchObject({passive:['fold','call'],minimumRaiseTo:100,maximumRaiseTo:1995});
 expect(lesson).not.toHaveProperty('grade');
 expect(completedDecisionLesson(session,1,1)).toBeUndefined();
});
it('is invariant to actual opponents cards and future runouts, while rejecting an active hand',()=>{
 const session=completed(),changed=structuredClone(session),h=current(changed);
 // Preserve the human cards and every public betting action, exchange unseen cards only.
 [h.holes[0][0],h.board[0]]=[h.board[0],h.holes[0][0]];
 [h.holes[1][0],h.holes[2][1]]=[h.holes[2][1],h.holes[1][0]];
 expect(completedDecisionLesson(changed,1,0)).toEqual(completedDecisionLesson(session,1,0));
 const active=start({...defaults(),hero:3},new Random(17),41);
 expect(completedDecisionLesson(active,1,0)).toBeUndefined();
});

it('routes chip calculations and all-in eligibility separately, without turning them into action advice',()=>{
 const chips=completed();chips.setup.objective='chip-ev';
 expect(completedDecisionLesson(chips,1,0)).toMatchObject({followUp:{unitId:'foundations-11'},explanation:{en:expect.stringContaining('50/(105+50)')}});
 let allIn=start({...defaults(),hero:2,stacks:Array(6).fill(100)},new Random(17),41);
 while(stateOf(current(allIn)).player>=0){const at=stateOf(current(allIn));allIn=act(allIn,at.player===3?'r:95':at.callCost?'call':'check');}
 const cursor=current(allIn).moves.findIndex(m=>m.actor===2);
 expect(completedDecisionLesson(allIn,1,cursor)).toMatchObject({followUp:{unitId:'foundations-06'},explanation:{en:expect.stringContaining('eligibility')}});
});
it('labels both heads-up blind positions after the practice field has shrunk',()=>{
 let session=start(defaults(),new Random(17),41);
 // Isolated two-survivor hand: six-seat capacity is retained, four players are out.
 const hand=current(session);hand.seats=[0,1];hand.holes=hand.holes.slice(0,2);
 hand.config={...hand.config,stacks:[2000,2000],button:0};
 session.stacks=[2000,2000,0,0,0,0];
 while(stateOf(current(session)).player>=0){const at=stateOf(current(session));session=act(session,at.callCost?'call':'check');}
 session.setup.hero=1;
 expect(completedDecisionLesson(session,1,1)?.view.position).toBe('BB');
 session.setup.hero=0;
 expect(completedDecisionLesson(session,1,0)?.view.position).toBe('BTN / SB');
});

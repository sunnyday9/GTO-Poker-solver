import { stateOf,type Session,type ActorQuery } from './session';
import type { DecisionModel } from '../analysis/session-model';
import { cardText } from '../solver/cards';
import { icmEquities } from '../solver/icm';
import { TRAINING_SCOPE } from './training-support';
import { comparisonAvailability,type ComparisonRequest } from './comparison';

/** A new post-hand study starts from public history, never a later saved public belief. */
export function completedComparisonQuery(session:Session,handNumber:number,cursor:number):ActorQuery|undefined {
 const hand=session.hands.find(h=>h.number===handNumber);
 if(!hand||stateOf(hand).player>=0||!Number.isInteger(cursor)||cursor<0||cursor>=hand.moves.length)return;
 const state=stateOf(hand,cursor),actor=state.player;
 if(actor<0||hand.seats[actor]!==session.setup.hero)return;
 const modelAt=(index:number,recordedAction:string):DecisionModel=>{
  const at=stateOf(hand,index);
  return {schema:'riverlab.decision.v1',cursor:index,street:(['preflop','flop','turn','river'] as const)[at.data.street],actor:at.player,
   actors:hand.seats.map(seat=>`Seat ${seat+1}`),board:at.deal.visibleBoard(at.data.street).map(cardText),config:structuredClone(hand.config),data:structuredClone(at.data),recordedAction};
 };
 return {identity:`${session.id}:review:${handNumber}:${cursor}:${actor}`,model:modelAt(cursor,hand.moves[cursor].action),own:[...hand.holes[actor]],
  objective:session.setup.objective,payouts:session.setup.payouts.slice(0,hand.seats.length),seed:(hand.policySeed+cursor*7919)>>>0,
  pending:hand.moves.slice(0,cursor).map((move,index)=>({model:modelAt(index,move.action),action:move.action,seed:(hand.policySeed+index*7919)>>>0}))};
}
const digest=async(value:unknown)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).map(v=>v.toString(16).padStart(2,'0')).join('');
/** Immutable, owned study identity is prepared only for completed human decisions. */
export async function prepareCompletedComparison(session:Session,handNumber:number,cursor:number){
 const query=completedComparisonQuery(session,handNumber,cursor);
 if(!query)return;
 const hand=session.hands.find(h=>h.number===handNumber)!,state=stateOf(hand,cursor);
 const gameHash=await digest({model:query.model,own:query.own,objective:query.objective,payouts:query.payouts});
 const rangesHash=await digest({method:TRAINING_SCOPE.policyRevision,initial:'neutral-factorized-public-ranges',pending:query.pending,seed:query.seed});
 const unit=query.objective==='icm'?'prize-units':'BB';
 const initialScale=query.objective==='icm'?icmEquities(query.model.config.stacks,query.payouts)[query.model.actor]:state.pot/query.model.config.bigBlind;
 const request:ComparisonRequest={key:await digest({identity:query.identity,gameHash,rangesHash,unit,source:TRAINING_SCOPE.policySourceDigest}),recordedAction:query.model.recordedAction,
  objective:query.objective,unit,engine:TRAINING_SCOPE.policyRevision,policySourceDigest:TRAINING_SCOPE.policySourceDigest,gameHash,rangesHash,
  baseline:query.objective==='icm'?'prize-equity-minus-hand-start':'chips-minus-hand-start-normalized-to-BB',
  actionAbstraction:[...state.actions()],maximumGapHalfWidth:query.objective==='icm'?.005*initialScale:Math.max(.01,.005*initialScale),
  assumptions:['Regular-prize final table; no bounties.','Neutral factorized public ranges conditioned on prior public actions; no actual opponent cards or future runout.','Public-belief response v2; maximum32 public and32 private updates,1000ms default.','This request is not a strategy-quality certificate.']};
 return {request,query,availability:comparisonAvailability({players:query.model.actors.length,street:query.model.street,objective:query.objective,revision:TRAINING_SCOPE.policyRevision})};
}

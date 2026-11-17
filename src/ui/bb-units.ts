import { toBigBlinds } from '../domain/blinds';
import type { NodeStrategy, SolvedAction } from '../solver/node-strategy';
import type { HandEvent } from '../domain/types';
export const bb=(amount:number,bigBlind:number,digits=3)=>toBigBlinds(amount,bigBlind).toLocaleString('en-US',{maximumFractionDigits:digits});
export const signedBB=(amount:number,bigBlind:number)=>`${amount>0?'+':''}${bb(amount,bigBlind)} BB`;
export function bbAction(action:SolvedAction,bigBlind:number):string{
  return action.label.replace(/^(Call|Bet|Raise to|All-in) ([\d,.]+)$/,(_,verb:string,amount:string)=>`${verb} ${bb(Number(amount.replaceAll(',','')),bigBlind)} BB`);
}
export function bbEventText(event:HandEvent|undefined,bigBlind:number):string{
  if(!event)return 'Before forced bets';
  const verbs:Record<string,string>={ante:'Ante','small-blind':'Small blind','big-blind':'Big blind',fold:'Fold',check:'Check',call:'Call',bet:'Bet',raise:'Raise to',return:'Return',collect:'Collect'};
  const verb=verbs[event.kind];if(!verb||!event.player)return event.text;
  const amount=event.kind==='raise'?event.to:event.amount;
  return `${event.player}: ${verb}${amount===undefined?'':` ${bb(amount,bigBlind)} BB`}${event.allIn?' · All-in':''}`;
}
/** Derived export view; original action identifiers and raw solver payloads retain their units. */
export function bbNode(node:NodeStrategy,bigBlind:number,evDivisor=bigBlind):NodeStrategy{
  const value=(n:number)=>toBigBlinds(n,bigBlind);
  return {...node,pot:value(node.pot),remaining:node.remaining.map(value),roundBets:node.roundBets.map(value),actions:node.actions.map(a=>({...a,label:bbAction(a,bigBlind)})),rows:node.rows.map(r=>({...r,actions:r.actions.map(a=>({...a,ev:a.ev/evDivisor,...(a.standardError==null?{}:{standardError:a.standardError/evDivisor})}))}))};
}

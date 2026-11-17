import type { DecisionModel } from '../analysis/session-model';
import { publicDeal } from '../analysis/session-model';
import { rangeMatrix, RANKS } from '../domain/range';
import { card } from './cards';
import { HoldemState, validateConfig,CURRENT_BETTING_RULES } from './holdem';
import type {BettingRules} from './holdem';
import type { RangePriors } from './session-solver';
import type { TerminalValuation } from './tournament-value';
import { icmEquities } from './icm';
import { icmValues } from './final-table-value';

export interface GeneralPositionRequest {
  street:'preflop'|'flop'|'turn'|'river';stacks:number[];button:number;smallBlind:number;bigBlind:number;ante:number;
  board:string[];actions:string[];ranges:string[];objective:'chip-ev'|'icm';payouts:number[];
  bettingRules?:BettingRules;
}
function labels(token:string):string[]{
  const matrix=rangeMatrix(),plain=(text:string)=>matrix.some(c=>c.label===text);
  if(plain(token)||token==='ALL'||/^[2-9TJQKA][cdhs][2-9TJQKA][cdhs]$/.test(token))return[token];
  if(token.endsWith('+')){
    const base=token.slice(0,-1);if(!plain(base))throw new Error(`Invalid range: ${token}`);
    if(base[0]===base[1])return[...RANKS.slice(0,RANKS.indexOf(base[0])+1)].map(r=>r+r);
    return[...RANKS.slice(RANKS.indexOf(base[0])+1,RANKS.indexOf(base[1])+1)].map(r=>base[0]+r+base[2]);
  }
  const [first,last,...extra]=token.split('-');
  if(extra.length||!last||!plain(first)||!plain(last))throw new Error(`Invalid range: ${token}`);
  const pair=first[0]===first[1]&&last[0]===last[1];
  if(!pair&&(first[0]!==last[0]||first[2]!==last[2]))throw new Error('Range intervals must share their high card and suitedness.');
  const a=RANKS.indexOf(pair?first[0]:first[1]),b=RANKS.indexOf(pair?last[0]:last[1]);
  return[...RANKS.slice(Math.min(a,b),Math.max(a,b)+1)].map(r=>pair?r+r:first[0]+r+first[2]);
}
/** Class/interval/plus notation expands to explicit weighted combos, without duplicate overlaps. */
export function parseGeneralRange(text:string,board:readonly string[]=[]):RangePriors[number]{
  if(typeof text!=='string'||text.length>30000)throw new Error('Invalid range text.');
  const matrix=rangeMatrix(board),known=new Set(board),seen=new Set<string>(),hands:RangePriors[number]=[];
  for(const part of text.trim().split(/[\s,;]+/).filter(Boolean)){
    const [notation,rawWeight,...extra]=part.split(':'),weight=rawWeight===undefined?1:Number(rawWeight);
    if(extra.length||!(weight>0&&weight<=1)||!Number.isFinite(weight))throw new Error('Range weights must be greater than zero and at most one.');
    for(const label of labels(notation)){
      const pairs=label==='ALL'?matrix.flatMap(c=>c.available):matrix.find(c=>c.label===label)?.available??[[label.slice(0,2),label.slice(2)]];
      for(const pair of pairs){const cards=pair.map(card);if(cards[0]===cards[1])throw new Error('Duplicate card in range combo.');if(pair.some(c=>known.has(c)))continue;const key=[...cards].sort((a,b)=>a-b).join(',');if(seen.has(key))throw new Error('Overlapping range entries duplicate a combo.');seen.add(key);hands.push({cards,weight});}
    }
  }
  if(!hands.length)throw new Error('The range has no board-compatible combos.');return hands;
}
export function generalValuation(model:DecisionModel,objective:'chip-ev'|'icm',payouts:readonly number[]):TerminalValuation|undefined{
  if(objective==='chip-ev')return undefined;
  if(payouts.length!==model.actors.length||payouts.some((v,i)=>!Number.isSafeInteger(v)||v<0||(i>0&&v>payouts[i-1]))||!payouts[0]||!Number.isSafeInteger(payouts.reduce((s,v)=>s+v,0)))throw new Error('Provide descending integer payouts for all remaining players.');
  const base=icmEquities(model.config.stacks,payouts);
  return{descriptor:{objective:'icm',unit:'minor-currency',currency:'prize-units',method:'exact-icm',bounty:'none',assumptions:['One-hand final-table ICM; all remaining players are seated; fixed blinds; no future bounty value.']},returns:state=>icmValues(state.settle().stacks,model.config.stacks,payouts).map((v,i)=>v-base[i])};
}
export function compileGeneralPosition(request:GeneralPositionRequest):{model:DecisionModel;priors:RangePriors;valuation:TerminalValuation|undefined;pot:number;remaining:number[];generatedActions:string[]}{
  const street=['preflop','flop','turn','river'].indexOf(request.street),players=request.stacks.length;
  if(street<0||players<2||players>9||request.board.length!==[0,3,4,5][street]||request.ranges.length!==players||!['chip-ev','icm'].includes(request.objective)||!Array.isArray(request.actions)||request.actions.length>256)throw new Error('Position street, board, player count or ranges do not match.');
  const config=validateConfig({stacks:request.stacks,button:request.button,smallBlind:request.smallBlind,bigBlind:request.bigBlind,ante:request.ante,betSizes:[.5,1],maxAggressions:null,bettingRules:request.bettingRules===undefined?CURRENT_BETTING_RULES:request.bettingRules});
  let state=HoldemState.initial(config,publicDeal(players,request.board));let cursor=0;
  for(const action of request.actions){if(typeof action!=='string'||!(/^(fold|check|call|r:[0-9]+)$/.test(action)))throw new Error('Actions use fold, check, call or r:raise-to-chips.');if(state.player<0)throw new Error('The public actions already end the hand.');state=state.child(action);cursor++;}
  const generatedActions:string[]=[];
  while(state.player>=0&&state.data.street<street){if(cursor>=256)throw new Error('Public prefix is too long.');const action=state.callCost?'call':'check';state=state.child(action);generatedActions.push(action);cursor++;}
  if(state.player<0||state.data.street!==street)throw new Error('This public prefix has no decision on the selected street.');
  const model:DecisionModel={schema:'riverlab.decision.v1',cursor,street:request.street,actor:state.player,actors:request.stacks.map((_,i)=>`Seat ${i+1}`),board:[...request.board],config:{...config,stacks:[...config.stacks],betSizes:[...config.betSizes]},data:structuredClone(state.data),recordedAction:state.callCost?'call':'check'};
  return{model,priors:request.ranges.map(text=>parseGeneralRange(text,request.board)),valuation:generalValuation(model,request.objective,request.payouts),pot:state.pot,remaining:[...state.data.remaining],generatedActions};
}

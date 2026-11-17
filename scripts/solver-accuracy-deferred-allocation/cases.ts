import {card} from '../../src/solver/cards';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import type {TicketRanges} from '../solver-accuracy-variance-baselines/weighted-deals';
export function freshCase(){
 const board=['Qc','9d','4h','2c'],known=new Set(board.map(card)),ranks='23456789TJQKA',weight=(p:number,a:number,b:number,suited:boolean)=>1+(2*Math.min(a,b)+Math.max(a,b)+(a===b?3:0)+(suited?5:0)+p*5)%8;
 const tickets:TicketRanges=Array.from({length:5},(_,p)=>{const rows=[];for(let a=0;a<52;a++)for(let b=a+1;b<52;b++)if(!known.has(a)&&!known.has(b))rows.push({cards:[a,b],tickets:weight(p,Math.floor(a/4),Math.floor(b/4),a%4===b%4)});return rows;});
 const ranges=Array.from({length:5},(_,p)=>{const tokens=[];for(let hi=12;hi>=0;hi--)for(let lo=hi;lo>=0;lo--)for(const suited of hi===lo?[false]:[true,false])tokens.push(ranks[hi]+ranks[lo]+(hi===lo?'':suited?'s':'o')+':'+weight(p,hi,lo,suited)/8);return tokens.join(',');});
 const position:GeneralPositionRequest={street:'turn',stacks:[450,500,550,650,400],button:2,smallBlind:25,bigBlind:50,ante:5,board,actions:['call','r:135','call','call','call','call','check','check','check','check','check'],ranges,objective:'icm',payouts:[900,500,200,0,0],bettingRules:CURRENT_BETTING_RULES};return{id:'fresh-five-turn-weighted-short-icm',position,tickets,seed:191309};
}

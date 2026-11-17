import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {card} from '../../src/solver/cards';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import type {Fixture} from '../solver-accuracy-contested-betting/reference';
import type {TicketRanges} from '../solver-accuracy-variance-baselines/weighted-deals';
export interface ResearchCase{id:string;position:GeneralPositionRequest;tickets:TicketRanges|null;fixture?:Fixture;cohort:'exposed-broad'|'earlier-cold-regression'|'fresh-weighted-flop';seed:number}
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
export function freshCase():ResearchCase{
 const board=['Js','8c','3d'],known=new Set(board.map(card)),ranks='23456789TJQKA',weight=(p:number,a:number,b:number,suited:boolean)=>1+(Math.min(a,b)+3*Math.max(a,b)+(a===b?1:0)+(suited?2:0)+2*p)%6;
 const tickets:TicketRanges=Array.from({length:6},(_,p)=>{const rows=[];for(let a=0;a<52;a++)for(let b=a+1;b<52;b++)if(!known.has(a)&&!known.has(b))rows.push({cards:[a,b],tickets:weight(p,Math.floor(a/4),Math.floor(b/4),a%4===b%4)});return rows;});
 const ranges=Array.from({length:6},(_,p)=>{const tokens=[];for(let hi=12;hi>=0;hi--)for(let lo=hi;lo>=0;lo--)for(const suited of hi===lo?[false]:[true,false])tokens.push(ranks[hi]+ranks[lo]+(hi===lo?'':suited?'s':'o')+':'+weight(p,hi,lo,suited)/6);return tokens.join(',');});
 const position:GeneralPositionRequest={street:'flop',stacks:[650,600,700,550,800,750],button:4,smallBlind:25,bigBlind:50,ante:5,board,actions:['call','r:125','call','call','call','call','call'],ranges,objective:'icm',payouts:[1200,700,400,200,0,0],bettingRules:CURRENT_BETTING_RULES};return{id:'fresh-six-flop-weighted-short-icm',position,tickets,cohort:'fresh-weighted-flop',seed:193341};
}
export function allCases():ResearchCase[]{
 const parent='output/solver-accuracy-deferred-allocation/matrix-v1',old=read(join(parent,'cases.json')),ids=['broad-preflop-9way-100bb-icm','fresh-four-flop-40bb-chip-ev','broad-preflop-6way-20bb-chip-ev','fresh-four-turn-weighted-20bb-chip-ev','fresh-five-turn-weighted-short-icm'];
 const broad:ResearchCase[]=ids.map((id,k)=>{const c=old.find((c:any)=>c.id===id);if(!c)throw Error('Missing parent root');return{id,position:c.position,tickets:c.ticketFile?read(join(parent,c.ticketFile)):null,cohort:'exposed-broad',seed:193301+2*k};});
 const historical=read('output/solver-accuracy-adaptive-sampling/development-v1/cases.json').filter((c:any)=>c.fixture&&c.method==='v7'&&c.budgetKind==='cold-time'),canonical=read('output/solver-accuracy-contested-betting/qualification-v4/artifacts/finite-cases.json');if(historical.length!==6)throw Error('Missing earlier cold regressions');
 const regressions:ResearchCase[]=historical.map((h:any,k:number)=>{const c=canonical.find((c:any)=>c.id===h.id);if(!c||c.position.bettingRules!==CURRENT_BETTING_RULES)throw Error('Missing current-rule requalification');const tickets:TicketRanges=c.fixture.ranges.map((r:any[])=>r.map(h=>{const n=Math.round(h.weight*1000);if(n<=0||Math.abs(h.weight-n/1000)>1e-12)throw Error('Non-integer historical ticket ratio');return{cards:h.cards.map(card),tickets:n};}));return{id:c.id,position:c.position,tickets,fixture:c.fixture,cohort:'earlier-cold-regression',seed:193321+2*k};});
 return[...broad,...regressions,freshCase()];
}

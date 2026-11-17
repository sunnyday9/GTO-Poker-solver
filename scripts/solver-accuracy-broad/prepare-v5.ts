import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {Random} from '../../src/solver/game';
import type {Fixture} from './reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite acceptance inputs');mkdirSync(out,{recursive:true});
const cases:Fixture[]=[],boards=[['Ah','Td','6c','8s','4d'],['Qc','Qs','9h','5d','2c']];
for(const players of [2,3,6,9])for(const objective of ['chip-ev','icm'] as const){
 const b=objective==='icm'?1:0,board=boards[b],rng=new Random(91357+players*97+b),deck=[...'23456789TJQKA'].flatMap(r=>[...'cdhs'].map(s=>r+s)).filter(c=>!board.includes(c));
 for(let i=0;i<deck.length;i++){const j=i+rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
 const base=Array.from({length:players},(_,p)=>deck.slice(2*p,2*p+2)),ranges=base.map((cards,p)=>[{cards,weight:.3+.1*(p%4)}]);
 for(let p=0;p<Math.min(players,4);p++)ranges[p].push({cards:p===0?[base[1][0],deck[2*players]]:deck.slice(2*players+2*p,2*players+2*p+2),weight:.65-.07*p});
 // Uniform per-player ante is representable. Full-ring low-SPR controls use
 // an authored preflop raise/call prefix; deep unrestricted roots remain a
 // separate unverified scope. No bound is inferred for excluded wagers.
 const stacks=Array.from({length:players},(_,p)=>players===2?1500+p*400:players===3?600+p*40:600),prefix=['r:'+(players===2?1200:500),...Array(players-1).fill('call')];
 cases.push({id:`fresh-scaled-${players}way-${objective}`,stacks,button:players-1,smallBlind:50,bigBlind:100,ante:10,board,prefix,ranges,objective,payouts:Array.from({length:players},(_,p)=>(players-p)**2*100)});
 if(players===3)cases.push({id:`fresh-open-${players}way-${objective}`,stacks:[400,500,600],button:1,smallBlind:50,bigBlind:100,ante:10,board,prefix:[],ranges,objective,payouts:[1000,400,150]});
}
const text=JSON.stringify(cases,null,2)+'\n';writeFileSync(join(out,'cases.json'),text);writeFileSync(join(out,'input-receipt.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases:cases.length,casesSha256:createHash('sha256').update(text).digest('hex'),seeds:[83117,94723],maxMs:5000,maxUpdates:100000,maxInformationSets:250000,referenceMaximumNodes:250000,gates:{chip:'each gain <=1% root chip pot',icm:'each prize gain <=1% total payout units'},outcomesViewed:false,boundary:'Fresh authored weighted finite river cases with BB100 and ante10, collision-aware hidden ranges, 2/3/6/9 players. Full-ring cases have explicitly low SPR. Open three-player cases retain larger wager trees and failures/resource exits. Not broad preflop or whole-hand equilibrium certification.'},null,2));console.log(JSON.stringify({out,cases:cases.length,pairedSlots:cases.length*4}));

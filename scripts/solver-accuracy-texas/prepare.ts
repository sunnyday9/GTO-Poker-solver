import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {Random} from '../../src/solver/game';
import type {Fixture} from './reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite acceptance inputs');mkdirSync(out,{recursive:true});
const cases:Fixture[]=[],boards=[['Ks','9d','5c','Th','2d'],['Jh','Jd','7s','4c','2d']];
for(const players of [3,6,9])for(const objective of ['chip-ev','icm'] as const)for(let b=0;b<boards.length;b++){
 const board=boards[b],rng=new Random(61343+players*101+b),deck=[...'23456789TJQKA'].flatMap(r=>[...'cdhs'].map(s=>r+s)).filter(c=>!board.includes(c));
 for(let i=0;i<deck.length;i++){const j=i+rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
 const base=Array.from({length:players},(_,p)=>deck.slice(2*p,2*p+2)),variable=Math.min(players,4),ranges=base.map((cards,p)=>[{cards,weight:.45+.05*(p%4)}]);
 for(let p=0;p<variable;p++)ranges[p].push({cards:p===0?[base[1][0],deck[2*players]]:deck.slice(2*players+2*p,2*players+2*p+2),weight:.25+.05*p});
 cases.push({id:`unseen-${players}way-${objective}-board${b+1}`,stacks:Array.from({length:players},(_,p)=>players===9?4:4+(p%3)),button:b===0?players-1:1,smallBlind:1,bigBlind:2,ante:0,board,prefix:[],ranges,objective,payouts:Array.from({length:players},(_,p)=>(players-p)**2*10)});
}
const text=JSON.stringify(cases,null,2)+'\n';writeFileSync(join(out,'cases.json'),text);writeFileSync(join(out,'input-receipt.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases:cases.length,casesSha256:createHash('sha256').update(text).digest('hex'),seeds:[61511,72931],maxMs:5000,maxUpdates:100000,maxInformationSets:250000,referenceMaximumNodes:25000,gates:{chip:'each gain <=1% starting chip pot',icm:'each prize gain <=1% total payout units'},outcomesViewed:false,boundary:'New weighted, collision-aware 3/6/9-player finite river controls. No broad multiplayer/ICM equilibrium certificate.'},null,2));
console.log(JSON.stringify({out,cases:cases.length,pairedSlots:cases.length*4}));

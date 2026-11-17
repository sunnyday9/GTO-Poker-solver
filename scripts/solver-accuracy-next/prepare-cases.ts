// Author new finite postflop acceptance games BEFORE their outcomes are viewed.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition,type GeneralPositionRequest} from '../../src/solver/general-position';
import {cardText} from '../../src/solver/cards';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite acceptance inputs');mkdirSync(out,{recursive:true});
const boards=[['As','7h','2d','Tc','6s'],['Jd','Th','9h','2c','5s'],['8c','8d','3h','Ks','2s'],['Kh','8h','3h','4c','Td']];
const ranges=[['QQ:0.7,JJ,ATs:0.5,KQs','KK:0.6,TT,A5s:0.4,76s'],['AA:0.7,QQ,KJs:0.5,87s','KK:0.6,TT,AQs:0.4,65s'],['AA:0.7,TT,AJs:0.5,QTs','QQ:0.6,99,A5s:0.4,76s'],['AA:0.7,JJ,AQs:0.5,QJs','QQ:0.6,TT,A5s:0.4,76s']];
const cases:any[]=[],slots:any[]=[];
for(let i=0;i<boards.length;i++)for(const street of ['flop','turn','river'] as const){
 const position:GeneralPositionRequest={street,stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:boards[i].slice(0,{flop:3,turn:4,river:5}[street]),actions:[],ranges:ranges[i],objective:'chip-ev',payouts:[100,0]},c=compileGeneralPosition(position),id=`unseen-${street}-${i+1}`;
 cases.push({id,position,model:c.model,priors:c.priors.map(r=>r.map(h=>({...h,cards:h.cards.map(cardText)}))),pot:c.pot,reference:{kind:'independent-finite-best-response'}});
 for(const seed of [18251,29009])slots.push({id:`${id}-s5-seed${seed}`,caseId:id,budget:{maxMs:5000,maxUpdates:100000,maxInformationSets:250000,seed}});
}
const text=JSON.stringify(cases,null,2)+'\n';writeFileSync(join(out,'cases.json'),text);writeFileSync(join(out,'slots.json'),JSON.stringify(slots,null,2)+'\n');writeFileSync(join(out,'authorship.json'),JSON.stringify({createdAt:new Date().toISOString(),cases:cases.length,slots:slots.length,casesSha256:createHash('sha256').update(text).digest('hex'),outcomesViewed:false,gate:'each player unilateral gain <=1% starting pot',boundary:'New authored restricted finite postflop games; no unrestricted-game certificate.'},null,2)+'\n');
console.log(JSON.stringify({out,cases:cases.length,slots:slots.length}));

import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {card} from '../../src/solver/cards';
import {SuitGroup} from './suit-group';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite equivariance checks');mkdirSync(out,{recursive:true});const cases=[];
for(const n of [3,6,9])for(const board of [[],['Ac','Kc','Qc'],['Ac','Ad','Ah','Ks'],['2c','3c','4c','5c','7c']])cases.push({id:n+'-'+board.length,request:{street:board.length===0?'preflop':board.length===3?'flop':board.length===4?'turn':'river',stacks:Array.from({length:n},(_,i)=>2000+100*(i%3)),button:n-1,smallBlind:50,bigBlind:100,ante:10,board,actions:[],ranges:Array(n).fill('ALL'),objective:n===3?'chip-ev':'icm',payouts:Array.from({length:n},(_,i)=>(n-i)**2*100)}});
const folded=JSON.parse(readFileSync('output/solver-accuracy-rules-replay/acceptance-v6-v1/cases.json','utf8')).find((c:any)=>c.id==='fresh-folded-tie-9configured-3active-icm');cases.push({id:'folded9',request:{street:'river',stacks:folded.stacks,button:folded.button,smallBlind:folded.smallBlind,bigBlind:folded.bigBlind,ante:folded.ante,board:folded.board,actions:folded.prefix,ranges:Array(9).fill('ALL'),objective:folded.objective,payouts:folded.payouts}});
const results=[];for(const f of cases){const c=compileGeneralPosition(f.request as any),known=c.model.board.map(card),group=new SuitGroup(c.priors,known),rng=new Random(7129);let decisions=0,maxUtilityError=0,terminal=0;
 for(let sample=0;sample<32;sample++){const deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c)),n=c.priors.length,count=2*n+5-known.length;for(let i=0;i<count;i++){const j=i+rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}const holes=Array.from({length:n},(_,p)=>deck.slice(2*p,2*p+2)),board=[...known,...deck.slice(2*n,count)],map=group.maps[sample%group.maps.length];let a=new HoldemState(c.model.config,new Deal(holes,board,false),c.model.data),b=new HoldemState(c.model.config,new Deal(holes.map(h=>h.map(v=>map[v])),board.map(v=>map[v]),false),c.model.data),steps=0;
  while(a.player>=0&&steps<128){assert.equal(a.player,b.player);assert.deepEqual(a.actions(),b.actions());const player=a.player;assert.equal(group.key(player,a.deal.holes[player],a.deal.visibleBoard(a.data.street),a.data.history),group.key(player,b.deal.holes[player],b.deal.visibleBoard(b.data.street),b.data.history));const actions=a.actions(),action=actions[rng.integer(actions.length)];a=a.child(action);b=b.child(action);steps++;decisions++;}
  assert.equal(a.player,-1);assert.equal(b.player,-1);assert.deepEqual(a.settle(),b.settle());const av=c.valuation?c.valuation.returns(a):a.returns(),bv=c.valuation?c.valuation.returns(b):b.returns();for(let p=0;p<n;p++)maxUtilityError=Math.max(maxUtilityError,Math.abs(av[p]-bv[p]));terminal++;
 }
 assert.equal(maxUtilityError,0);results.push({id:f.id,group:group.maps.length,terminal,decisions,maxUtilityError});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Physical suit-transformed full trajectories: legal actions, exact visible keys, settlement and built-in chip/ICM returns agree. Random authored runs, not independent payout or equilibrium verification.'},null,2));

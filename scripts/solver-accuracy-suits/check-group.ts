import assert from 'node:assert/strict';
import {mkdirSync,existsSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {card,canonicalObservation,canonicalBoard} from '../../src/solver/cards';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {SuitGroup} from './suit-group';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite suit checks');mkdirSync(out,{recursive:true});
const compile=(board:string[]=[])=>compileGeneralPosition({street:board.length===0?'preflop':board.length===3?'flop':board.length===4?'turn':'river',board,stacks:[2000,2100,2200],button:2,smallBlind:50,bigBlind:100,ante:10,actions:[],ranges:['ALL','ALL','ALL'],objective:'chip-ev',payouts:[1000,600,0]}),full=compile(),g=new SuitGroup(full.priors,[]);assert.equal(g.maps.length,24);
const roots=new Set(full.priors[0].map(h=>g.key(0,h.cards,[],[])));assert.equal(roots.size,169);
const result=[];for(const [board,size]of [[[],24],[['Ac','Kc','Qc'],6],[['Ac','Kd','Qh'],1],[['Ac','Ad','Ah'],6],[['Ac','Ad','Ah','Ks'],6],[['Ac','Ad','Ah','Ks','Qc'],2]] as [string[],number][]){const c=compile(board),group=new SuitGroup(c.priors,board.map(card));assert.equal(group.maps.length,size);result.push({board,group:size});for(const m of group.maps)for(const h of c.priors[0].slice(0,100))assert.equal(group.key(0,h.cards,board.map(card),['call']),group.key(0,h.cards.map(v=>m[v]),board.map(v=>m[card(v)]),['call']));}
const weighted=structuredClone(full.priors);weighted[2][0].weight*=1+1e-12;const partial=new SuitGroup(weighted,[]);assert.equal(partial.maps.length,4);assert.ok(partial.maps.length<g.maps.length);const almost=structuredClone(full.priors);almost[1][0].weight+=Number.EPSILON;assert.equal(new SuitGroup(almost,[]).maps.length,4);
// Canonical equality iff some allowed permutation maps the exact observation.
const observations=[];for(const h of full.priors[0].slice(0,90))for(const board of [[card('Ac'),card('Kd'),card('Qh')],[card('Ac'),card('Ad'),card('Ah'),card('Ks')],[card('2c'),card('3d'),card('4h'),card('5s'),card('6c')]])if(new Set([...h.cards,...board]).size===h.cards.length+board.length)observations.push({own:h.cards,board});
for(const group of [g,partial]){const bins=new Map<string,typeof observations>();for(const o of observations){const k=group.key(1,o.own,o.board,['check','call']),bin=bins.get(k)??[];bin.push(o);bins.set(k,bin);for(const m of group.maps)assert.equal(k,group.key(1,o.own.map(c=>m[c]),o.board.map(c=>m[c]),['check','call']));}
 for(const bin of bins.values())for(const o of bin){const a=bin[0];assert.ok(group.maps.some(m=>JSON.stringify([...a.own.map(c=>m[c])].sort((x,y)=>x-y))===JSON.stringify([...o.own].sort((x,y)=>x-y))&&JSON.stringify(canonicalBoard(a.board.map(c=>m[c])))===JSON.stringify(canonicalBoard(o.board))));}}
// Distinct reveals/history stay distinct even with full suit symmetry.
const own=['2c','3d'].map(card),flop=['Ac','Kd','Qh'].map(card),turn=card('Js'),river=card('Tc');assert.notEqual(g.key(0,own,[...flop,turn,river],[]),g.key(0,own,[...flop,river,turn],[]));assert.notEqual(g.key(0,own,flop,['call']),g.key(0,own,flop,['check']));assert.notEqual(g.key(0,own,flop,[]),g.key(1,own,flop,[]));
for(const o of observations){const canonical=g.cards(o.own,o.board);assert.equal(canonicalObservation(o.own,o.board),canonicalObservation(canonical.own,canonical.board));}
assert.throws(()=>new SuitGroup([[{cards:[0,1],weight:1}],[{cards:[2,3],weight:1}]], [0,4,8]));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',rootCombos:1326,rootOrbits:roots.size,boardGroups:result,weightedOtherSeatRestrictsGroup:partial.maps.length,tinyWeightDifferenceRestrictsGroup:true,orbitEquivalenceObservations:observations.length,historyAndRevealOrderPreserved:true,boundary:'Exact prior/root stabilizer and observation group orbits only; no regret operator, strategy convergence or production quality certificate.'},null,2));

import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {root,legal,child,type State} from '../solver-accuracy-contested-betting/reference';
import {validateTickets,type TicketRanges} from '../solver-accuracy-variance-baselines/weighted-deals';
import {bettingData} from '../solver-accuracy-branch-sampling/finite';
import {allCases} from './cases';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks=[];
for(const c of allCases()){
 const compiled=compileGeneralPosition(c.position),known=compiled.model.board.map(card);
 if(c.tickets){validateTickets(c.tickets,known);for(let p=0;p<compiled.priors.length;p++){const range=compiled.priors[p];const rows:TicketRanges[number]=c.tickets[p];const weights:Map<string,number>=new Map(rows.map(h=>[[...h.cards].sort((a,b)=>a-b).join(','),h.tickets]));const total:number=rows.reduce((s,h)=>s+h.tickets,0),compiledTotal:number=range.reduce((s,h)=>s+h.weight,0);assert.equal(weights.size,range.length);for(const h of range){const n=weights.get([...h.cards].sort((a,b)=>a-b).join(','));assert.ok(n!==undefined);assert.ok(Math.abs(h.weight/compiledTotal-n/total)<1e-12);}}}
 if(!c.fixture)continue;const f=c.fixture,available=Array.from({length:52},(_,i)=>i).filter(v=>!known.includes(v)),deal=new Deal(compiled.priors.map((_,p)=>available.slice(2*p,2*p+2)),known,false),s=new HoldemState(compiled.model.config,deal,compiled.model.data);let nodes=0,decisions=0,terminals=0,raisedDecisions=0;
 const walk=(a:HoldemState,b:State)=>{assert.ok(++nodes<=50000);assert.equal(a.player,b.actor);if(a.player<0){terminals++;return;}assert.deepEqual(a.actions(),legal(f,b));assert.deepEqual(a.data,bettingData(b));decisions++;raisedDecisions+=Number(a.data.aggressions>0);for(const action of a.actions())walk(a.child(action),child(f,b,action));};walk(s,root(f));assert.ok(raisedDecisions>0);checks.push({id:c.id,nodes,decisions,terminals,raisedDecisions,status:'passed',allActivePublicDtosAndMenusIdentical:true,ticketLawMatchesCompiledPriors:true,currentBettingRules:f.bettingRules});
}
assert.equal(checks.length,8);writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,weightedLawsChecked:allCases().filter(c=>c.tickets).length,boundary:'Zero-training, full public-tree adapter qualification for earlier finite regressions under current rules. No strategy gains or quality selection; terminal bookkeeping fields are not policy observations.'},null,2));console.log(JSON.stringify({status:'passed',finiteTrees:checks.length,nodes:checks.reduce((s,c)=>s+c.nodes,0)}));

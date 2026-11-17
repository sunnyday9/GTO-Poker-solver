import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {SuitGroup as Original} from './suit-group';
import {SuitGroup as Fast} from './suit-group-fast';
import {SuitSolver as OriginalSolver} from './scalar-profile';
import {SuitSolver as FastSolver} from './fast-scalar-profile';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Random} from '../../src/solver/game';
import {card} from '../../src/solver/cards';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite fast symmetry checks');mkdirSync(out,{recursive:true});
const prior=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),results=[];let comparisons=0;
for(const known of [[],['Ac','Kc','Qc'],['Ac','Kd','Qh'],['Ac','Ad','Ah','Ks'],['Ac','Ad','Ah','Ks','Qc']]){const position={...prior[3].position,street:known.length===0?'preflop':known.length===3?'flop':known.length===4?'turn':'river',board:known,actions:[],stacks:[2000,2100,2200],button:2,ranges:['ALL','ALL','ALL'],payouts:[1000,600,0]},compiled=compileGeneralPosition(position),slow=new Original(compiled.priors,known.map(card)),fast=new Fast(compiled.priors,known.map(card)),rng=new Random(751);assert.deepEqual(slow.permutations,fast.permutations);
 for(let i=0;i<2000;i++){const cards=rng.deal(7),own=cards.slice(0,2),board=cards.slice(2,2+[0,3,4,5][i%4]);assert.deepEqual(fast.cards(own,board),slow.cards(own,board));assert.equal(fast.key(i%3,own,board,['check','call']),slow.key(i%3,own,board,['check','call']));comparisons++;}
 results.push({known,group:fast.maps.length,observations:2000});
}
for(const c of prior){const compiled=compileGeneralPosition(c.position),budget={seed:67111,maxMs:120000,maxUpdates:512,maxInformationSets:250000},slow=new OriginalSolver(compiled.model,compiled.priors,budget,compiled.valuation),fast=new FastSolver(compiled.model,compiled.priors,budget,compiled.valuation);while(slow.step()){}while(fast.step()){}assert.deepEqual(fast.checkpoint(),slow.checkpoint());assert.deepEqual(fast.rootPolicies(),slow.rootPolicies());}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',comparisons,groups:results,fixedUpdateProfileControls:prior.length,bitwiseTrainerSamplerAndPoliciesEqual:true,boundary:'Allocation optimization produces identical representative tuples/keys and fixed512update profile checkpoints. No new symmetry, changed sampler or accuracy claim.'},null,2));

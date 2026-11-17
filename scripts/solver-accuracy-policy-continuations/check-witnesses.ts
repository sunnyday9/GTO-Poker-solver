import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {evaluateRiver as original,type Fixture} from '../solver-accuracy-rules-replay/reference';
import {evaluateRiver as exported} from './response-reference';
import {WitnessFamily,responseKey} from './witness-family';
import {DiagnosticFamily,observe} from './policies';
import {PolicyContinuation} from './continuation';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {Random} from '../../src/solver/game';
import {card} from '../../src/solver/cards';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite response witness checks');mkdirSync(out,{recursive:true});
const fixtures:Fixture[]=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),results=[];
for(const f of fixtures){const policy=(s:any,h:any,a:string[])=>{const seed=s.actor+s.history.length+h.cards.join('').split('').reduce((v:number,c:string)=>v+c.charCodeAt(0),0),w=a.map((_,i)=>1+(seed+3*i)%7),sum=w.reduce((x,y)=>x+y,0);return w.map(v=>v/sum);},a=original(f,policy),b=exported(f,policy);assert.deepEqual(a.value,b.value);assert.deepEqual(a.bestResponse,b.bestResponse);assert.deepEqual(a.gains,b.gains);
 const family=new WitnessFamily(f,new DiagnosticFamily('stochastic')),added=family.add(b.responses),again=added.family.add(b.responses);assert.ok(added.added);assert.ok(!again.added);assert.equal(again.family.id,added.family.id);assert.equal(added.family.options.length,5);const context=new PolicyContinuation(compileFixture(f),added.family,1,'exact',new Random(1)),witnessValues=[];
 for(let target=0;target<f.stacks.length;target++){const value=original(f,(s,h,actions)=>{if(s.actor!==target)return policy(s,h,actions);const own=h.cards.map(card),states=context.trace(s.actor,own,f.board.map(card),s.history),dto=observe(states.at(-1)!);const row=added.family.probabilities('witness:0',dto);assert.equal(row.length,actions.length);assert.equal(row.filter(v=>v===1).length,1);return[...row];}).value[target];assert.ok(Math.abs(value-b.bestResponse[target])<1e-10);witnessValues.push(value);}
 assert.throws(()=>added.family.probabilities('witness:0',{player:0,own:[0,1],board:[],history:[],actions:['check'],remaining:f.stacks,committed:f.stacks,roundBets:f.stacks,folded:f.stacks.map(()=>false),currentBet:0,bigBlind:f.bigBlind,button:f.button}),/outside declared/);
 results.push({id:f.id,status:'passed',responseRows:Object.keys(b.responses).length,originalBestResponse:b.bestResponse,realizedWitnessValues:witnessValues,witnessHash:added.witnessHash});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,deduplication:true,outsideScopeRejected:true,boundary:'Exported actor-own-card/public-history response tables preserve original independent values/gains and realize each exact BR against the same frozen opponents. Tables are bound to each finite river fixture; no broad-game blueprint or multiplayer convergence claim.'},null,2));

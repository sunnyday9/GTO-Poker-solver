import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {vectorExternalIteration,type VectorState} from '../solver-accuracy-broad-vectors/vector-operator';
import type {GameState} from '../../src/solver/game';
import {HiddenChoice} from '../solver-accuracy-continuations/hidden-choice';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite hidden selector operator evidence');mkdirSync(out,{recursive:true});
const sigma=[[.25,.75],[0,1],[2/3,1/3]],epsilon=.1,proposal=sigma.map(p=>p.map(v=>(1-epsilon)*v+epsilon/2));
const utility=(a:readonly number[])=>{const u0=(a[0]===a[1]?3:-2)+a[2],u1=(a[1]===a[2]?2:-3)-a[0];return[u0,u1,-u0-u1];};
const context={order:[0,1,2],options:()=>['a','b'],key:(p:number)=>'selector:'+p,utility:(s:ReadonlyMap<number,string>)=>utility([0,1,2].map(p=>s.get(p)==='a'?0:1))},root=new HiddenChoice(context);
// Independent full tree operator over literal action tuples, not the adapter.
const expected=sigma.map(()=>({regrets:[0,0],sums:[0,0]}));
function full(actor:number,actions:number[],reach:number[]):number[]{if(actor===3)return utility(actions);const children=[0,1].map(a=>full(actor+1,[...actions,a],reach.map((r,p)=>p===actor?r*sigma[actor][a]:r))),value=[0,1,2].map(p=>children.reduce((s,u,a)=>s+sigma[actor][a]*u[p],0)),opponent=reach.reduce((p,r,i)=>i===actor?p:p*r,1);for(let a=0;a<2;a++){expected[actor].regrets[a]+=opponent*(children[a][actor]-value[actor]);expected[actor].sums[a]+=reach[actor]*sigma[actor][a];}return value;}
full(0,[],[1,1,1]);assert.ok(Math.abs(expected[2].sums[0]-8/3)<1e-14);
const toVector=(s:GameState,target:number):VectorState=>({player:s.player,actions:()=>s.actions(),child:a=>toVector(s.child(a),target),updaterKey:()=>s.informationKey(),opponentKey:()=>s.informationKey(),utilities:()=>[s.returns()[target]]});
const trainer=()=>{const t=new OutcomeCfr(51,100);for(let p=0;p<3;p++)t.nodes.set(context.key(p),{actions:['a','b'],regrets:[...sigma[p]],sums:[0,0],visits:0});return t;},delta=(t:OutcomeCfr)=>sigma.map((p,i)=>{const n=t.nodes.get(context.key(i))!;return{regrets:n.regrets.map((r,a)=>r-p[a]),sums:[...n.sums]};}),maxDiff=(a:typeof expected,b:typeof expected)=>Math.max(...a.flatMap((r,p)=>(['regrets','sums'] as const).flatMap(k=>r[k].map((v,i)=>Math.abs(v-b[p][k][i])))));
const fullTrainer=trainer();chanceCfrIteration(fullTrainer,root,3,1,1000);const fullError=maxDiff(expected,delta(fullTrainer));assert.ok(fullError<1e-13);
class NeedChoice extends Error{constructor(readonly q:number[]){super('Need one finite proposal choice');}}
const results=[];
for(let target=0;target<3;target++){
 const mean=sigma.map(()=>({regrets:[0,0],sums:[0,0]}));let mass=0,samples=0;
 const enumerate=(tape:number[],probability:number)=>{const t=trainer();let cursor=0;t.rng.choose=q=>{assert.ok(proposal.some(p=>p.every((v,i)=>Math.abs(v-q[i])<1e-14)));if(cursor===tape.length)throw new NeedChoice([...q]);return tape[cursor++];};
  try{vectorExternalIteration(t,toVector(root,target),target,[1],1,epsilon,1000);assert.equal(cursor,tape.length);const d=delta(t);for(let p=0;p<3;p++)for(const field of ['regrets','sums'] as const)for(let a=0;a<2;a++)mean[p][field][a]+=probability*d[p][field][a];mass+=probability;samples++;}
  catch(error){if(!(error instanceof NeedChoice))throw error;for(let a=0;a<2;a++)enumerate([...tape,a],probability*error.q[a]);}
 };enumerate([],1);const desired=expected.map((row,p)=>p===target?row:{regrets:[0,0],sums:[0,0]}),error=maxDiff(desired,mean);assert.ok(Math.abs(mass-1)<1e-13);assert.ok(error<1e-13);results.push({target,status:'passed',sampledTraversalTrees:samples,proposalMass:mass,maxError:error});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',fullCfrMaximumError:fullError,externalSampling:results,zeroOpponentPolicyIncluded:true,sharedLaterSelectorRows:true,ownAverageMultiplicity:[1,2,4],boundary:'Exact traversal-proposal expectation for actual hidden-selector adapter, production full CFR and transactional width-one vector external CFR, compared with independent literal3player full-tree operator. Raw own-average history multiplicity is fixed per infoset and normalizes away. No convergence or broad strategy certificate.'},null,2));

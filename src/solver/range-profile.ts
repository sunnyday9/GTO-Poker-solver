import type {DecisionModel} from '../analysis/session-model';
import type {RangePriors} from './session-solver';
import type {TerminalValuation} from './tournament-value';
import type {GeneralBudget,GeneralPolicyRow} from './general-solver';
import {Deal,HoldemState} from './holdem';
import {rankHand,canonicalBoard} from './cards';
import {Random} from './game';
import {ResourceLimitError} from './cfr';

interface PublicNode {id:number;state:HoldemState;actions:string[];children:(PublicNode|undefined)[];payoff:number[][];tables:Map<string,Table>}
interface Table {regrets:Float64Array;sums:Float64Array;policy:Float64Array;visits:number;normalizedVisits:number;count:number;covered:number;lastRound:number}
interface Layout {valid:Uint8Array[];ranks?:Int32Array[];order?:Int32Array[];bytes:number}
interface Delta {table:Table;regrets:Float64Array;sums:Float64Array}
interface EquityKernel {win:Float64Array;tie:Float64Array}
const handKey=(cards:readonly number[])=>Math.min(...cards)*52+Math.max(...cards);
const observation=(board:readonly number[])=>board.length<3||board[0]<=board[1]&&board[1]<=board[2]?board.join(','):canonicalBoard(board).join(',');
const historyKey=(history:readonly string[])=>JSON.stringify(history);
// A card set fits exactly in a JS integer (52 bits). Only card-layout and
// all-in equity caches ignore order; observations retain turn/river reveal order.
const cardBits=Array.from({length:52},(_,c)=>2**c);
const cardSetKey=(cards:readonly number[])=>{let key=0;for(const c of cards)key+=cardBits[c];return key;};
class Deadline extends Error{}

/** Original range-vector DCFR implementation using the public betting tree.
 * Inspired by TexasSolver's vector traversal, with published DCFR
 * (alpha=1.5,beta=0,gamma=2) for exact traversal and linear CFR weighting for
 * sampled traversals. Retaining negative sampled regrets avoids forgetting
 * statistical evidence after a few unlucky runouts. No vendor code is used.
 * Each pass updates one player's complete private range. Chance is fully
 * enumerated when the declared information-set cap can hold the public tree;
 * otherwise one public runout is sampled independently of private cards.
 */
export class RangeProfileCfr {
 readonly root:PublicNode;
 readonly fullChance:boolean;
 readonly traversal:'range-vector-full-chance'|'range-vector-public-chance'|'range-vector-public-outcome';
 readonly ranges:RangePriors;
 readonly weights:Float64Array[];
 private readonly ownIndices:Map<number,number>[];
 private readonly same:Int32Array[];
 private readonly history=new Map<string,PublicNode>();
 private readonly layouts=new Map<number,Layout>();
 private layoutBytes=0;
 private readonly positiveProducts:number[]=[1];
 private readonly equities=new Map<number,EquityKernel>();
 private equityScalars=0;
 private readonly makeNode:(state:HoldemState)=>PublicNode;
 private readonly rng:Random;
 private readonly mass=new Float64Array(52);
 private readonly lowerCards=new Float64Array(52);
 private readonly upperCards=new Float64Array(52);
 private readonly started:number;
 private readonly deadline:number;
 private nodes=0;
 private visits=0;
 private scalars=0;
 private trained=0;
 private readonly estimatedRows:number;
 informationSets=0;
 passes=0;
 phase:'running'|'time-budget'|'update-budget'|'resource-limit'='running';
 message?:string;

 constructor(readonly model:DecisionModel,priors:RangePriors,readonly budget:GeneralBudget,root:HoldemState,readonly valuation?:TerminalValuation,started=performance.now(),readonly enumerateActions=true){
  if(priors.length!==2)throw Error('Range profiles require two players.');
  if(priors.some(r=>!r.length||r.some(h=>!Number.isFinite(h.weight)||h.weight<=0)))throw Error('Range profiles require positive finite private-card weights.');
  const feasible=priors.map((r,p)=>r.map(h=>priors[1-p].some(other=>h.cards.every(c=>!other.cards.includes(c)))));
  if(feasible.some(r=>!r.some(Boolean)))throw Error('The ranges have no mutually compatible private deals.');
  this.started=started;this.deadline=started+budget.maxMs;this.rng=new Random(budget.seed^0x4f1bbcdc);this.ranges=priors;
  this.weights=priors.map((range,p)=>Float64Array.from(range,(h,i)=>feasible[p][i]?h.weight:0));
  this.ownIndices=priors.map(r=>new Map(r.map((h,i)=>[handKey(h.cards),i])));
  this.same=priors.map((r,p)=>Int32Array.from(r,h=>this.ownIndices[1-p].get(handKey(h.cards))??-1));
  const representative=root.deal;
  class OutcomeDeal extends Deal {constructor(readonly outcome:number){super(representative.holes,representative.board,false);}override rank(player:number){return player===0?2+this.outcome:2;}}
  const outcomes=[-1,0,1].map(o=>new OutcomeDeal(o));
  let forecast=0;
  const build=(state:HoldemState):PublicNode=>{
   if(++this.nodes>(enumerateActions?512:8192))throw new ResourceLimitError('Range-vector public-tree storage limit reached.');
   const actions=[...state.actions()];if(state===root&&state.player>=0&&!actions.includes(model.recordedAction)){state.child(model.recordedAction);actions.push(model.recordedAction);}
   const node:PublicNode={id:this.nodes,state,actions,children:[],tables:new Map(),payoff:state.player<0?outcomes.map(deal=>{const s=new HoldemState(state.config,deal,state.data,state.initialPot);return valuation?[...valuation.returns(s)]:[...s.returns()];}):[]};
   if(state.player>=0){this.history.set(historyKey(state.data.history),node);let ways=1;for(let count=model.board.length;count<[0,3,4,5][state.data.street];count++)ways*=50-count;forecast+=ways*priors[state.player].length;}
   node.children=enumerateActions?actions.map(a=>build(state.child(a))):Array(actions.length);return node;
  };
  this.makeNode=build;this.root=build(root);
  // Preflop full-deck enumeration is deliberately never attempted in a turn's
  // compute budget. Sampling is public and range-vectorized on every street.
  let publicRunouts=1;for(let count=model.board.length;count<5;count++)publicRunouts*=52-count;
  const rankingWork=publicRunouts*(priors[0].length+priors[1].length);
  this.estimatedRows=enumerateActions?forecast:Infinity;this.fullChance=enumerateActions&&model.board.length>=3&&forecast<=budget.maxInformationSets&&rankingWork<=budget.maxMs*200;
  this.traversal=!enumerateActions?'range-vector-public-outcome':this.fullChance?'range-vector-full-chance':'range-vector-public-chance';
 }
 private child(node:PublicNode,action:number){return node.children[action]??(node.children[action]=this.makeNode(node.state.child(node.actions[action])));}
 private checkTime(){if((++this.visits&127)===0&&performance.now()>=this.deadline)throw new Deadline();}
 private layout(board:readonly number[],showdown=false):Layout{
  const key=cardSetKey(board);let result=this.layouts.get(key);
  if(!result){const known=new Set(board),valid=this.ranges.map(r=>Uint8Array.from(r,h=>Number(h.cards.every(c=>!known.has(c)))));result={valid,bytes:valid.reduce((s,a)=>s+a.byteLength,0)+256};this.layouts.set(key,result);this.layoutBytes+=result.bytes;}
  if(showdown&&!result.ranks){result.ranks=this.ranges.map((r,p)=>Int32Array.from(r,(h,i)=>result!.valid[p][i]?rankHand([...h.cards,...board]):0));result.order=result.ranks.map(r=>Int32Array.from(r.keys()).sort((a,b)=>r[a]-r[b]));const bytes=[...result.ranks,...result.order].reduce((s,a)=>s+a.byteLength,0);result.bytes+=bytes;this.layoutBytes+=bytes;}
  while(this.layouts.size>8192||this.layoutBytes>16*1024*1024){const first=this.layouts.entries().next().value!;this.layoutBytes-=first[1].bytes;this.layouts.delete(first[0]);}
  return result;
 }
 private table(node:PublicNode,board:number[]):Table{
  const key=observation(board);let table=node.tables.get(key);if(table)return table;
  const p=node.state.player,valid=this.layout(board).valid[p],count=valid.reduce((s,v)=>s+v,0),size=this.ranges[p].length*node.actions.length;
  if(this.informationSets+count>this.budget.maxInformationSets)throw new ResourceLimitError('Range-vector information-set budget reached.');
  // Compact numeric storage is bounded independently of JS object overhead.
  if((this.scalars+this.equityScalars+size*3)*8>96*1024*1024)throw new ResourceLimitError('Range-vector persistent numeric-buffer budget reached.');
  table={regrets:new Float64Array(size),sums:new Float64Array(size),policy:new Float64Array(size),visits:0,normalizedVisits:-1,count,covered:0,lastRound:0};node.tables.set(key,table);this.informationSets+=count;this.scalars+=size*3;return table;
 }
 private normalize(table:Table,actions:number){if(table.normalizedVisits===table.visits)return;for(let h=0;h<table.policy.length;h+=actions){let total=0;for(let a=0;a<actions;a++)total+=Math.max(0,table.regrets[h+a]);for(let a=0;a<actions;a++)table.policy[h+a]=total>0?Math.max(0,table.regrets[h+a])/total:1/actions;}table.normalizedVisits=table.visits;}
 private equity(board:number[]):EquityKernel|undefined{
  const key=cardSetKey(board),existing=this.equities.get(key);if(existing)return existing;
  const n=this.ranges[0].length,m=this.ranges[1].length,size=n*m;
  let runouts=1;for(let count=board.length;count<5;count++)runouts*=52-count;
  if(size*runouts>5_000_000)return undefined;
  // This is an optional exact acceleration. If it cannot fit, preserve the
  // original enumerating operator rather than altering the represented game.
  if((this.scalars+this.equityScalars+2*size)*8>96*1024*1024||this.equityScalars+2*size>4_000_000)return undefined;
  const kernel={win:new Float64Array(size),tie:new Float64Array(size)},valid=this.layout(board).valid;
  for(let i=0;i<n;i++)for(let j=0;j<m;j++)if(!valid[0][i]||!valid[1][j]||this.ranges[0][i].cards.some(c=>this.ranges[1][j].cards.includes(c)))kernel.win[i*m+j]=-1;
  const walk=(current:number[],probability:number)=>{
   this.checkTime();
   if(current.length<5){const denominator=52-current.length-4;for(let c=0;c<52;c++)if(!current.includes(c))walk([...current,c],probability/denominator);return;}
   const layout=this.layout(current,true);
   for(let i=0;i<n;i++)if(layout.valid[0][i])for(let j=0;j<m;j++){const k=i*m+j;if(kernel.win[k]<0||!layout.valid[1][j])continue;const a=layout.ranks![0][i],b=layout.ranks![1][j];if(a>b)kernel.win[k]+=probability;else if(a===b)kernel.tie[k]+=probability;}
  };
  walk(board,1);this.equities.set(key,kernel);this.equityScalars+=2*size;return kernel;
 }
 private terminal(node:PublicNode,target:number,board:number[],opponentReach:Float64Array):Float64Array{
  this.checkTime();
  if(!node.state.data.folded.some(Boolean)&&board.length<5){
   const kernel=this.equity(board);
   if(kernel){const output=new Float64Array(this.ranges[target].length),m=this.ranges[1].length;
    for(let h=0;h<output.length;h++)for(let j=0;j<opponentReach.length;j++){const i=target===0?h:j,k=i*m+(target===0?j:h),win=kernel.win[k];if(win<0)continue;const tie=kernel.tie[k],loss=Math.max(0,1-win-tie),payoff=target===0?win*node.payoff[2][0]+tie*node.payoff[1][0]+loss*node.payoff[0][0]:loss*node.payoff[0][1]+tie*node.payoff[1][1]+win*node.payoff[2][1];output[h]+=opponentReach[j]*payoff;}return output;
   }
   const output=new Float64Array(this.ranges[target].length),denominator=52-board.length-4;
   for(let c=0;c<52;c++)if(!board.includes(c)){const child=this.terminal(node,target,[...board,c],opponentReach);for(let h=0;h<output.length;h++)output[h]+=child[h]/denominator;}return output;
  }
  const fold=node.state.data.folded.some(Boolean),layout=this.layout(board,!fold),other=1-target,own=this.ranges[target],opponent=this.ranges[other],output=new Float64Array(own.length);
  const mass=this.mass,lowCards=this.lowerCards,highCards=this.upperCards;mass.fill(0);lowCards.fill(0);highCards.fill(0);let total=0;
  for(let j=0;j<opponent.length;j++)if(layout.valid[other][j]){const w=opponentReach[j];total+=w;mass[opponent[j].cards[0]]+=w;mass[opponent[j].cards[1]]+=w;}
  const payoff=target===0?[node.payoff[0][0],node.payoff[1][0],node.payoff[2][0]]:[node.payoff[2][1],node.payoff[1][1],node.payoff[0][1]];
  const ownOrder=fold?Array.from(own.keys()):layout.order![target],otherOrder=fold?[]:layout.order![other];let lo=0,hi=0,lower=0,inclusive=0;
  for(const i of ownOrder){
   if(!layout.valid[target][i])continue;const[a,b]=own[i].cards,same=this.same[target][i],overlap=same<0||!layout.valid[other][same]?0:opponentReach[same],compatible=Math.max(0,total-mass[a]-mass[b]+overlap);
   if(fold){output[i]=compatible*payoff[1];continue;}
   const rank=layout.ranks![target][i];
   while(lo<otherOrder.length&&layout.ranks![other][otherOrder[lo]]<rank){const j=otherOrder[lo++];if(layout.valid[other][j]){const w=opponentReach[j];lower+=w;lowCards[opponent[j].cards[0]]+=w;lowCards[opponent[j].cards[1]]+=w;}}
   while(hi<otherOrder.length&&layout.ranks![other][otherOrder[hi]]<=rank){const j=otherOrder[hi++];if(layout.valid[other][j]){const w=opponentReach[j];inclusive+=w;highCards[opponent[j].cards[0]]+=w;highCards[opponent[j].cards[1]]+=w;}}
   const below=Math.max(0,lower-lowCards[a]-lowCards[b]),atMost=Math.max(below,inclusive-highCards[a]-highCards[b]+overlap);
   output[i]=payoff[2]*below+payoff[1]*Math.max(0,atMost-below)+payoff[0]*Math.max(0,compatible-atMost);
  }return output;
 }
 private walk(node:PublicNode,target:number,board:number[],ownReach:Float64Array,opponentReach:Float64Array,chance:number,deltas:Delta[],runout?:number[],inverseSample=1):Float64Array{
  this.checkTime();
  const visible=[0,3,4,5][node.state.data.street];
  if(node.state.player>=0&&board.length<visible){
   if(runout)return this.walk(node,target,runout.slice(0,visible),ownReach,opponentReach,chance,deltas,runout,inverseSample);
   const output=new Float64Array(this.ranges[target].length),denominator=52-board.length-4;
   for(let c=0;c<52;c++)if(!board.includes(c)){const value=this.walk(node,target,[...board,c],ownReach,opponentReach,chance/denominator,deltas,undefined,inverseSample);for(let h=0;h<output.length;h++)output[h]+=value[h]/denominator;}return output;
  }
  if(node.state.player<0)return this.terminal(node,target,runout??board,opponentReach);
  const p=node.state.player,table=this.table(node,board),count=node.actions.length;this.normalize(table,count);
  if(!this.enumerateActions){
   // One public action is proposed uniformly for the whole range. It never
   // depends on the actor's actual private cards. Importance correction covers
   // both the sampled prefix and the sampled action-value estimate.
   const a=this.rng.integer(count),nextInverse=inverseSample*count;
   if(!Number.isFinite(nextInverse)||nextInverse>1e100)throw new ResourceLimitError('Public-action sampling importance exceeded numeric limits.');
   const source=p===target?ownReach:opponentReach,next=Float64Array.from(source,(v,h)=>v*table.policy[h*count+a]);
   const value=this.walk(this.child(node,a),target,board,p===target?next:ownReach,p===target?opponentReach:next,chance,deltas,runout,nextInverse);
   const output=Float64Array.from(value,(v,h)=>v*count*(p===target?table.policy[h*count+a]:1));
   if(p===target)this.delta(table,target,board,ownReach,output,deltas,chance*inverseSample,runout,(h,index)=>index===a?value[h]*count:0);
   return output;
  }
  const output=new Float64Array(this.ranges[target].length),children:Float64Array[]=[];
  // Branches are synchronous and deltas copy their reach-weighted sums before
  // returning, so one next-reach vector can serve every sibling action.
  const source=p===target?ownReach:opponentReach,next=new Float64Array(source.length);
  for(let a=0;a<count;a++){
   for(let h=0;h<source.length;h++)next[h]=source[h]*table.policy[h*count+a];
   const value=this.walk(this.child(node,a),target,board,p===target?next:ownReach,p===target?opponentReach:next,chance,deltas,runout,inverseSample);children.push(value);
   for(let h=0;h<output.length;h++)output[h]+=p===target?table.policy[h*count+a]*value[h]:value[h];
  }
  if(p===target)this.delta(table,target,board,ownReach,output,deltas,chance*inverseSample,runout,(h,a)=>children[a][h]);return output;
 }
 private delta(table:Table,target:number,board:number[],ownReach:Float64Array,output:Float64Array,deltas:Delta[],importance:number,runout:number[]|undefined,actionValue:(hand:number,action:number)=>number){
  const count=table.regrets.length/output.length,valid=this.layout(runout??board).valid[target],regrets=new Float64Array(table.regrets.length),sums=new Float64Array(table.sums.length);
  for(let h=0;h<output.length;h++)if(valid[h])for(let a=0;a<count;a++){const index=h*count+a;regrets[index]=importance*(actionValue(h,a)-output[h]);sums[index]=importance*ownReach[h]*table.policy[index];if(!Number.isFinite(regrets[index])||!Number.isFinite(sums[index]))throw new ResourceLimitError('Range-vector update exceeded numeric limits.');}
  deltas.push({table,regrets,sums});
 }
 step():boolean{
  if(this.phase!=='running')return false;
  if(this.passes>=this.budget.maxUpdates){this.phase='update-budget';return false;}
  if(performance.now()>=this.deadline){this.phase='time-budget';return false;}
  const target=this.passes%2,round=Math.floor(this.passes/2)+1,deltas:Delta[]=[];
  let runout:number[]|undefined;
  if(!this.fullChance){const known=this.model.board.map(c=>{const ranks='23456789TJQKA',suits='cdhs';return ranks.indexOf(c[0])*4+suits.indexOf(c[1]);});const deck=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c));for(let i=0;i<5-known.length;i++){const j=i+this.rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}runout=[...known,...deck.slice(0,5-known.length)];}
  const board=this.root.state.deal.visibleBoard(this.root.state.data.street) as number[];
  try{
   this.walk(this.root,target,[...board],this.weights[target],this.weights[1-target],1,deltas,runout);
   if(performance.now()>=this.deadline)throw new Deadline();
  }catch(error){if(error instanceof Deadline)this.phase='time-budget';else if(error instanceof ResourceLimitError){this.phase='resource-limit';this.message=error.message;}else throw error;return false;}
  const positive=this.fullChance?round**1.5/(round**1.5+1):round/(round+1),negative=this.fullChance?.5:positive;
  if(this.fullChance)while(this.positiveProducts.length<=round){const t=this.positiveProducts.length;this.positiveProducts.push(this.positiveProducts[t-1]*(t**1.5/(t**1.5+1)));}
  for(const d of deltas){const table=d.table,skipped=round-table.lastRound-1,positiveCatchup=this.fullChance?this.positiveProducts[round-1]/this.positiveProducts[table.lastRound]:(table.lastRound+1)/round,negativeCatchup=this.fullChance?.5**skipped:positiveCatchup,averageCatchup=this.fullChance?(table.lastRound/round)**2:table.lastRound/round;
   // Public sampling can skip a table for many rounds. Catch up every omitted
   // global DCFR discount before this round's delta, not just visited rounds.
   for(let i=0;i<table.regrets.length;i++){const prior=table.regrets[i]*(table.regrets[i]>=0?positiveCatchup:negativeCatchup),regret=prior+d.regrets[i];table.regrets[i]=regret*(regret>=0?positive:negative);table.sums[i]=table.sums[i]*averageCatchup+d.sums[i];}let covered=0;
   const nodeSize=d.sums.length/this.ranges[target].length;for(let h=0;h<this.ranges[target].length;h++){let sum=0;for(let a=0;a<nodeSize;a++)sum+=table.sums[h*nodeSize+a];if(sum>0)covered++;}this.trained+=covered-table.covered;table.covered=covered;table.visits++;table.lastRound=round;}
  this.passes++;return true;
 }
 policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):Omit<GeneralPolicyRow,'cards'|'weight'>{
  const node=this.history.get(historyKey(history)),table=node?.tables.get(observation(board)),index=this.ownIndices[player]?.get(handKey(own));
  if(node&&node.actions.join('|')!==actions.join('|'))throw Error('Range-profile policy observation has inconsistent actions.');
  const result=actions.map(()=>1/actions.length);let covered=false;
  if(table&&index!==undefined){let sum=0;for(let a=0;a<actions.length;a++)sum+=table.sums[index*actions.length+a];if(sum>0){covered=true;for(let a=0;a<actions.length;a++)result[a]=table.sums[index*actions.length+a]/sum;}}
  return{actions:[...actions],frequencies:result,covered,updates:covered?table!.visits:0,source:covered?'trained-average':'uniform-untrained'};
 }
 get fallbackRate(){const denominator=Number.isFinite(this.estimatedRows)?this.estimatedRows:this.informationSets;return denominator?Math.max(0,1-this.trained/denominator):1;}
 get coverageBasis(){return Number.isFinite(this.estimatedRows)?'declared-public-tree' as const:'encountered-public-tree' as const;}
 get elapsedMs(){return Math.round(performance.now()-this.started);}
 get storage(){return{informationSets:this.informationSets,persistentNumericBytes:(this.scalars+this.equityScalars)*8,equityKernelBytes:this.equityScalars*8,cachedBoards:this.layouts.size,cardCacheBytes:this.layoutBytes};}
}

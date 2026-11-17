import {HoldemState,Deal} from '../../src/solver/holdem';
import {card,canonicalBoard,validateCards} from '../../src/solver/cards';
import {generalInformationKey} from '../../src/solver/general-solver';
import {Random,type GameState} from '../../src/solver/game';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {HiddenChoice} from '../solver-accuracy-continuations/hidden-choice';
import type {ReadPolicy} from '../solver-accuracy-continuations/river-library';
import {observe,checked,type PolicyFamily} from './policies';
type Compiled=ReturnType<typeof compileGeneralPosition>;
export class ContinuationDeadline extends Error{}
export interface EvaluationLimits{maxExactVisits:number;maxRolloutDecisions:number;deadline:number}
const defaults:EvaluationLimits={maxExactVisits:20000,maxRolloutDecisions:256,deadline:Infinity};
const same=(a:readonly unknown[],b:readonly unknown[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/** Compact policy commitments. Exact and rollout semantics are explicit. */
export class PolicyContinuation{
 readonly limits:EvaluationLimits;readonly rootLength:number;readonly known:number[];
 readonly work={rollouts:0,rolloutDecisions:0,exactCalls:0,exactVisits:0,terminalEvaluations:0,zeroOwnReach:0};
 constructor(readonly compiled:Compiled,readonly family:PolicyFamily,readonly cutoff:number,readonly evaluation:'exact'|'rollout',readonly rolloutRng:Random,limits:Partial<EvaluationLimits>={}){
  this.limits={...defaults,...limits};if(!Number.isSafeInteger(cutoff)||cutoff<0||!['exact','rollout'].includes(evaluation)||!family.options.length||new Set(family.options).size!==family.options.length||!Number.isSafeInteger(this.limits.maxExactVisits)||this.limits.maxExactVisits<1||!Number.isSafeInteger(this.limits.maxRolloutDecisions)||this.limits.maxRolloutDecisions<1)throw Error('Invalid compact continuation.');this.rootLength=compiled.model.data.history.length;this.known=compiled.model.board.map(card);
 }
 key(player:number,own:readonly number[],board:readonly number[],history:readonly string[]){return generalInformationKey(player,own,board,history);}
 menuKey(player:number,own:readonly number[],board:readonly number[],history:readonly string[]){return JSON.stringify(['private-policy-menu-v1',this.family.id,player,[...own].sort((a,b)=>a-b),canonicalBoard(board),history]);}
 value(state:HoldemState){this.work.terminalEvaluations++;return this.compiled.valuation?this.compiled.valuation.returns(state):state.returns();}
 node(state:HoldemState,depth=0):GameState{
  if(state.player<0||depth<this.cutoff)return new Prefix(this,state,depth);
  const order=state.data.remaining.flatMap((left,p)=>left>0&&!state.data.folded[p]?[p]:[]);
  return new HiddenChoice({order,options:()=>this.family.options,key:p=>this.menuKey(p,state.deal.holes[p],state.deal.visibleBoard(state.data.street),state.data.history),utility:selected=>this.evaluate(state,selected)});
 }
 root(deal:Deal){return this.node(new HoldemState(this.compiled.model.config,deal,this.compiled.model.data));}
 evaluate(cut:HoldemState,selected:ReadonlyMap<number,string>):readonly number[]{return this.evaluation==='exact'?this.exact(cut,selected):this.rollout(cut,selected);}
 policy(state:HoldemState,selected:ReadonlyMap<number,string>){const option=selected.get(state.player);if(option===undefined)throw Error('Missing player continuation selection.');const o=observe(state);return checked(this.family.probabilities(option,o),o.actions);}
 exact(cut:HoldemState,selected:ReadonlyMap<number,string>):number[]{
  this.work.exactCalls++;let visits=0;const walk=(s:HoldemState):number[]=>{if(++visits>this.limits.maxExactVisits)throw new ResourceLimitError('Exact continuation visit limit.');if((visits&31)===1&&performance.now()>=this.limits.deadline)throw new ContinuationDeadline();this.work.exactVisits++;if(s.player<0)return[...this.value(s)];const p=this.policy(s,selected),a=s.actions(),value=this.compiled.model.config.stacks.map(()=>0);for(let i=0;i<a.length;i++)if(p[i]>0){const child=walk(s.child(a[i]));for(let j=0;j<value.length;j++)value[j]+=p[i]*child[j];}return value;};return walk(cut);
 }
 rollout(cut:HoldemState,selected:ReadonlyMap<number,string>):number[]{
  this.work.rollouts++;let state=cut,steps=0;while(state.player>=0){if(++steps>this.limits.maxRolloutDecisions)throw new ResourceLimitError('Continuation rollout decision limit.');if((steps&15)===1&&performance.now()>=this.limits.deadline)throw new ContinuationDeadline();const p=this.policy(state,selected),actions=state.actions(),a=this.rolloutRng.choose(p);if(!Number.isInteger(a)||a<0||a>=actions.length)throw Error('Invalid rollout action sample.');state=state.child(actions[a]);this.work.rolloutDecisions++;}return[...this.value(state)];
 }
 /** Rebuild public action trace from actor-view cards only. Filler cards are
  * used solely for legal public betting replay and never for policy/payoff. */
 trace(player:number,own:readonly number[],board:readonly number[],history:readonly string[]):HoldemState[]{
  validateCards([...own,...board]);if(own.length!==2||![0,3,4,5].includes(board.length)||board.length<this.known.length||!same(canonicalBoard(board.slice(0,this.known.length)),canonicalBoard(this.known))||!same(history.slice(0,this.rootLength),this.compiled.model.data.history))throw Error('Invalid actor-view continuation history.');
  const n=this.compiled.priors.length;if(!Number.isInteger(player)||player<0||player>=n)throw Error('Invalid continuation actor.');const used=new Set([...own,...board]),holes:number[][]=Array.from({length:n},()=>[]),take=()=>{for(let c=0;c<52;c++)if(!used.has(c)){used.add(c);return c;}throw Error('No replay filler card.');};holes[player]=[...own];for(let p=0;p<n;p++)if(p!==player)holes[p]=[take(),take()];const full=[...board];while(full.length<5)full.push(take());let state=new HoldemState(this.compiled.model.config,new Deal(holes,full,false),this.compiled.model.data);const states=[state];
  while(state.data.history.length<history.length){const length=state.data.history.length;if(!same(state.data.history,history.slice(0,length)))throw Error('Public replay diverged.');const entry=history[length],colon=entry.indexOf(':');if(colon<0||Number(entry.slice(0,colon))!==state.player)throw Error('Invalid public replay action.');state=state.child(entry.slice(colon+1));if(state.deal.visibleBoard(state.data.street).length>board.length||!same(state.data.history,history.slice(0,state.data.history.length)))throw Error('Replay requires unavailable public observations.');states.push(state);if(states.length>258)throw new ResourceLimitError('Continuation replay action limit.');}
  if(!same(state.data.history,history)||state.player!==player)throw Error('Actor/history does not match replay.');return states;
 }
 lift(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[],read:ReadPolicy,conditionOwnActions=true):number[]{
  const states=this.trace(player,own,board,history),depth=states.length-1,current=states[depth];if(!same(current.actions(),actions))throw Error('Continuation query action mismatch.');if(depth<this.cutoff)return checked(read(this.key(player,own,board,history),actions),actions);
  const cut=states[this.cutoff],menu=this.family.options,mass=checked(read(this.menuKey(player,own,cut.deal.visibleBoard(cut.data.street),cut.data.history),menu),menu),logs=mass.map(v=>v>0?Math.log(v):-Infinity);
  if(conditionOwnActions)for(let j=this.cutoff;j<depth;j++)if(states[j].player===player){const s=states[j],o=observe(s),entry=history[s.data.history.length],a=entry.slice(entry.indexOf(':')+1),index=o.actions.indexOf(a);if(index<0)throw Error('Missing own replay action.');for(let k=0;k<menu.length;k++){const p=checked(this.family.probabilities(menu[k],o),o.actions)[index];logs[k]+=p>0?Math.log(p):-Infinity;}}
  const max=Math.max(...logs);if(max===-Infinity){this.work.zeroOwnReach++;return actions.map(()=>1/actions.length);}const weights=logs.map(v=>Math.exp(v-max)),total=weights.reduce((a,b)=>a+b,0),result=actions.map(()=>0),o=observe(current);for(let k=0;k<menu.length;k++){const p=checked(this.family.probabilities(menu[k],o),actions);for(let a=0;a<actions.length;a++)result[a]+=weights[k]/total*p[a];}return result;
 }
}
class Prefix implements GameState{
 readonly player:number;constructor(readonly context:PolicyContinuation,readonly state:HoldemState,readonly depth:number){this.player=state.player;}actions(){return this.state.actions();}informationKey(){return this.context.key(this.player,this.state.deal.holes[this.player],this.state.deal.visibleBoard(this.state.data.street),this.state.data.history);}child(a:string){return this.context.node(this.state.child(a),this.depth+1);}returns(){if(this.player>=0)throw Error('Nonterminal policy prefix utility.');return this.context.value(this.state);}
}

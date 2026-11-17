import {HoldemState,Deal} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {generalInformationKey} from '../../src/solver/general-solver';
import {ResourceLimitError} from '../../src/solver/cfr';
import type {GameState} from '../../src/solver/game';
import type {compileGeneralPosition} from '../../src/solver/general-position';
import {HiddenChoice} from './hidden-choice';
export type ReadPolicy=(key:string,actions:readonly string[])=>readonly number[];
export interface Plan{readonly id:string;readonly actions:ReadonlyMap<string,string>}
export interface Layout{readonly history:readonly string[];readonly order:readonly number[];readonly plans:readonly (readonly Plan[])[];readonly publicNodes:number;readonly jointChoices:number}
type Compiled=ReturnType<typeof compileGeneralPosition>;
const historyKey=(h:readonly string[])=>JSON.stringify(h);
const actionOf=(entry:string)=>entry.slice(entry.indexOf(':')+1);
/** Research-only complete finite RIVER continuation plans. Full downstream
 * public histories are enumerated. No hand-strength or future-card model. */
export class RiverLibrary{
 readonly layouts=new Map<string,Layout>();readonly states=new Map<string,HoldemState>();
 readonly board:number[];readonly startLength:number;
 constructor(readonly compiled:Compiled,readonly representative:Deal,readonly cutoff:number,readonly mode:'complete'|'first'='complete',readonly maxPlans=4096,readonly maxPublicNodes=4096,readonly maxJointChoices=1000000){
  if(compiled.model.street!=='river'||!Number.isSafeInteger(cutoff)||cutoff<0||!Number.isSafeInteger(maxPlans)||maxPlans<1||!Number.isSafeInteger(maxPublicNodes)||maxPublicNodes<1||!Number.isSafeInteger(maxJointChoices)||maxJointChoices<1)throw Error('Invalid finite river library.');
  this.board=compiled.model.board.map(card);this.startLength=compiled.model.data.history.length;
 }
 exactKey(player:number,own:readonly number[],history:readonly string[]){return generalInformationKey(player,own,this.board,history);}
 selectorKey(player:number,own:readonly number[],history:readonly string[]){return JSON.stringify(['complete-river-private-menu-v1',this.mode,player,[...own].sort((a,b)=>a-b),this.board,history]);}
 layout(cut:HoldemState):Layout{
  const key=historyKey(cut.data.history),cached=this.layouts.get(key);if(cached)return cached;
  if(cut.player<0)throw Error('Terminal state needs no continuation.');
  const n=this.compiled.priors.length,decisions:Array<{key:string;actions:readonly string[]}[]>=Array.from({length:n},()=>[]);let publicNodes=0;
  const walk=(s:HoldemState)=>{if(++publicNodes>this.maxPublicNodes)throw new ResourceLimitError('Finite continuation public-node limit.');if(s.player<0)return;decisions[s.player].push({key:historyKey(s.data.history),actions:[...s.actions()]});for(const a of s.actions())walk(s.child(a));};walk(cut);
  const order=decisions.flatMap((rows,p)=>rows.length?[p]:[]),plans=decisions.map(rows=>{
   const count=rows.reduce((count,row)=>count*row.actions.length,1);if(!Number.isSafeInteger(count)||count>this.maxPlans)throw new ResourceLimitError('Complete continuation-plan limit.');
   return Array.from({length:this.mode==='first'?1:count},(_,index)=>{let digits=index;const choices=new Map<string,string>();for(const row of rows){choices.set(row.key,row.actions[digits%row.actions.length]);digits=Math.floor(digits/row.actions.length);}return{id:'plan:'+index,actions:choices};});
  }),jointChoices=order.reduce((p,actor)=>p*plans[actor].length,1);if(!Number.isSafeInteger(jointChoices)||jointChoices>this.maxJointChoices)throw new ResourceLimitError('Continuation joint-choice limit.');
  const result={history:[...cut.data.history],order,plans,publicNodes,jointChoices};this.layouts.set(key,result);return result;
 }
 value(state:HoldemState){return this.compiled.valuation?this.compiled.valuation.returns(state):state.returns();}
 resolve(cut:HoldemState,layout:Layout,selected:ReadonlyMap<number,string>):readonly number[]{
  let state=cut,steps=0;while(state.player>=0){if(++steps>128)throw new ResourceLimitError('Continuation exceeded128decisions.');const plan=layout.plans[state.player].find(p=>p.id===selected.get(state.player));if(!plan)throw Error('Missing selected policy.');const action=plan.actions.get(historyKey(state.data.history));if(!action||!state.actions().includes(action))throw Error('Incomplete or illegal continuation plan.');state=state.child(action);}return this.value(state);
 }
 node(state:HoldemState):GameState{
  if(state.player<0||state.data.history.length-this.startLength<this.cutoff)return new PrefixState(this,state);
  const layout=this.layout(state);return new HiddenChoice({order:layout.order,options:p=>layout.plans[p].map(plan=>plan.id),key:p=>this.selectorKey(p,state.deal.holes[p],state.data.history),utility:selected=>this.resolve(state,layout,selected)});
 }
 root(deal:Deal){return this.node(new HoldemState(this.compiled.model.config,deal,this.compiled.model.data));}
 publicState(history:readonly string[]):HoldemState{
  const key=historyKey(history),cached=this.states.get(key);if(cached)return cached;
  if(history.slice(0,this.startLength).join('|')!==this.compiled.model.data.history.join('|'))throw Error('Wrong public history prefix.');
  let s=new HoldemState(this.compiled.model.config,this.representative,this.compiled.model.data);for(const entry of history.slice(this.startLength)){if(entry==='/'||Number(entry.slice(0,entry.indexOf(':')))!==s.player)throw Error('Invalid finite river history.');s=s.child(actionOf(entry));}this.states.set(key,s);return s;
 }
 /** Kuhn realization-equivalent lift: condition a player's committed plan on
  * that player's own observed past continuation actions. Opponent selections
  * and cards never enter this conditional distribution. */
 lift(player:number,own:readonly number[],history:readonly string[],actions:readonly string[],read:ReadPolicy,conditionOwnActions=true):number[]{
  if(history.length-this.startLength<this.cutoff)return checked(read(this.exactKey(player,own,history),actions),actions.length);
  const cutHistory=history.slice(0,this.startLength+this.cutoff),cut=this.publicState(cutHistory),layout=this.layout(cut),plans=layout.plans[player],menu=plans.map(p=>p.id),probability=checked(read(this.selectorKey(player,own,cutHistory),menu),menu.length),result=actions.map(()=>0);let mass=0;
  for(let i=0;i<plans.length;i++){const plan=plans[i];let compatible=true;
   if(conditionOwnActions)for(let j=cutHistory.length;j<history.length;j++){const entry=history[j];if(Number(entry.slice(0,entry.indexOf(':')))===player&&plan.actions.get(historyKey(history.slice(0,j)))!==actionOf(entry)){compatible=false;break;}}
   if(!compatible)continue;const action=plan.actions.get(historyKey(history)),index=actions.indexOf(action!);if(index<0)throw Error('Lift queried outside continuation policy support.');result[index]+=probability[i];mass+=probability[i];
  }
  return mass?result.map(v=>v/mass):actions.map(()=>1/actions.length);
 }
}
function checked(p:readonly number[],size:number):number[]{if(p.length!==size||p.some(v=>!Number.isFinite(v)||v<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('Invalid continuation policy probabilities.');return[...p];}
class PrefixState implements GameState{
 readonly player:number;constructor(readonly library:RiverLibrary,readonly state:HoldemState){this.player=state.player;}actions(){return this.state.actions();}informationKey(){return this.library.exactKey(this.player,this.state.deal.holes[this.player],this.state.data.history);}child(a:string){return this.library.node(this.state.child(a));}returns(){if(this.player>=0)throw Error('Nonterminal prefix utility.');return this.library.value(this.state);}
}

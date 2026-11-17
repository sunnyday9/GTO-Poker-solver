// Extensive-game response extraction using the independent river reference.
// No production trainer, HoldemState, deal, ranking or settlement imports.
import {initial, legal, child, settlement} from '../solver-accuracy-root-index/reference-repair';
import type {Fixture, Hand, State} from '../solver-accuracy-root-index/reference-repair';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
import {PopulationLimit} from './meta';

export type FinitePolicy = (state: State, hand: Hand, actions: readonly string[]) => readonly number[];
export interface FiniteLimits {maximumNodes:number; maximumWorlds:number; maximumWorldNodePlayerCells:number; maximumDepth:number; maximumDealAttempts:number; maximumPolicyRows:number; deadline:number}
interface World {indices:number[]; holes:string[][]; mass:number}
interface Node {state:State; actions:string[]; children:Node[]; terminal:number[][]}
export interface ResponseRow {history:readonly string[]; own:readonly string[]; actions:readonly string[]; frequencies:readonly number[]}
export function responseKey(history:readonly string[], own:readonly string[]) {return JSON.stringify([history,[...own].sort()]);}
function freezeDeep<T>(x:T):T {if(x && typeof x==='object'){for(const v of Object.values(x))freezeDeep(v);Object.freeze(x);}return x;}
const cardPattern=/^[2-9TJQKA][cdhs]$/;

/** Complete finite river game on the reference canonical sizing menu. Exact
 * enumeration in floating arithmetic, not an unrestricted or interval proof.
 * Every BR action is chosen per own hand/public history across hidden worlds. */
export class FiniteRiverResponses {
 readonly fixture:Fixture;
 readonly limits:Readonly<FiniteLimits>;
 readonly worlds:number;
 readonly nodes:number;
 readonly rootPot:number;
 #worlds:World[]=[];
 #tree:Node;
 constructor(input:Fixture, limits:Partial<FiniteLimits>={}) {
  this.limits=Object.freeze({maximumNodes:200000,maximumWorlds:4096,maximumWorldNodePlayerCells:20000000,maximumDepth:256,maximumDealAttempts:1000000,maximumPolicyRows:2000000,deadline:Infinity,...limits});
  const l=this.limits;
  if(![l.maximumNodes,l.maximumWorlds,l.maximumWorldNodePlayerCells,l.maximumDepth,l.maximumDealAttempts,l.maximumPolicyRows].every(v=>Number.isSafeInteger(v)&&v>0)||typeof l.deadline!=='number'||Number.isNaN(l.deadline))throw Error('Invalid finite-response limits');
  this.checkTime();
  this.fixture=freezeDeep(structuredClone(input));const f=this.fixture,n=f.stacks.length;
  if(n<2||n>9||!Number.isInteger(f.button)||f.button<0||f.button>=n||!f.stacks.every(v=>Number.isSafeInteger(v)&&v>0)||!Number.isSafeInteger(f.stacks.reduce((s,v)=>s+v,0))||![f.smallBlind,f.bigBlind,f.ante].every(Number.isSafeInteger)||f.smallBlind<1||f.bigBlind<f.smallBlind||f.ante<0||f.board.length!==5||new Set(f.board).size!==5||f.board.some(c=>!cardPattern.test(c))||f.ranges.length!==n||!['chip-ev','icm'].includes(f.objective)||f.bettingRules!==undefined&&!['permissive-increment-v1','contestable-increment-v2'].includes(f.bettingRules))throw Error('Invalid finite river fixture');
  for(const range of f.ranges){
   const keys=new Set<string>();
   if(!range.length)throw Error('Empty finite range');
   for(const h of range){const key=[...h.cards].sort().join(',');if(h.cards.length!==2||h.cards.some(c=>!cardPattern.test(c)||f.board.includes(c))||new Set(h.cards).size!==2||!Number.isFinite(h.weight)||h.weight<=0||keys.has(key))throw Error('Invalid/duplicate finite hand');keys.add(key);}
  }
  if(!Array.isArray(f.prefix)||f.prefix.length>l.maximumDepth||f.prefix.some(a=>typeof a!=='string'))throw new PopulationLimit('Finite root-prefix capacity/shape');
  const logs:number[]=[];let dealAttempts=0;
  const deals=(indices:number[],holes:string[][],logMass:number,used:ReadonlySet<string>)=>{
   this.checkTime();const p=indices.length;
   if(p===n){if(this.#worlds.length>=l.maximumWorlds)throw new PopulationLimit('Finite world capacity exceeded');this.#worlds.push({indices,holes,mass:0});logs.push(logMass);return;}
   f.ranges[p].forEach((h,i)=>{if(++dealAttempts>l.maximumDealAttempts)throw new PopulationLimit('Finite deal-attempt capacity exceeded');if(!h.cards.some(c=>used.has(c)))deals([...indices,i],[...holes,[...h.cards]],logMass+Math.log(h.weight),new Set([...used,...h.cards]));});
  };deals([],[],0,new Set(f.board));
  if(!logs.length)throw Error('No compatible finite worlds');
  const high=Math.max(...logs),scaled=logs.map(x=>Math.exp(x-high)),total=scaled.reduce((s,v)=>s+v,0);
  if(scaled.some(v=>v===0)||!Number.isFinite(total)||!(total>0))throw new PopulationLimit('Finite chance-mass numerical range');
  this.#worlds.forEach((w,i)=>{w.mass=scaled[i]/total;if(w.mass===0)throw new PopulationLimit('Finite chance normalization underflow');});this.worlds=this.#worlds.length;
  const base=f.objective==='icm'?subsetPrizeEquity(f.stacks,f.payouts,f.stacks):f.stacks.map(()=>0);
  let start=initial(f);
  for(const action of f.prefix){
   this.checkTime();const menu=legal(f,start);
   if(!menu.includes(action)&&(!/^r:[1-9]\d*$/.test(action)||!menu.some(a=>a.startsWith('r:'))||!Number.isSafeInteger(Number(action.slice(2)))))throw Error('Invalid finite root-prefix action');
   start=child(f,start,action,true);
  }
  while(start.actor>=0&&start.street<3){this.checkTime();start=child(f,start,start.current>start.bets[start.actor]?'call':'check');}
  if(start.street!==3||start.actor<0)throw Error('No finite river decision');
  this.rootPot=start.paid.reduce((s,v)=>s+v,0);let nodes=0,policyRows=0;
  const build=(state:State,depth:number):Node=>{
   this.checkTime();if(depth>l.maximumDepth)throw new PopulationLimit('Finite public depth capacity exceeded');
   if(++nodes>l.maximumNodes||nodes*this.worlds*n>l.maximumWorldNodePlayerCells)throw new PopulationLimit('Finite world/node/player capacity exceeded');
   const actions=legal(f,state),node:Node={state:freezeDeep(state),actions,children:[],terminal:[]};
   if(state.actor<0){node.terminal=this.#worlds.map(w=>{const final=settlement(f,state,w.holes),u=f.objective==='chip-ev'?final.map((v,p)=>v-f.stacks[p]):subsetPrizeEquity(final,f.payouts,f.stacks).map((v,p)=>v-base[p]);if(!u.every(Number.isFinite))throw new PopulationLimit('Finite terminal utility overflow');return u;});}
   else {policyRows+=f.ranges[state.actor].length;if(policyRows>l.maximumPolicyRows)throw new PopulationLimit('Finite policy-row capacity exceeded');node.children=actions.map(a=>build(child(f,state,a),depth+1));}
   return node;
  };this.#tree=build(start,0);this.nodes=nodes;this.checkTime();Object.freeze(this);
 }
 private checkTime(){if(performance.now()>=this.limits.deadline)throw new PopulationLimit('Finite-response deadline');}
 evaluate(policy:FinitePolicy) {
  const f=this.fixture,n=f.stacks.length,W=this.worlds;
  const rows=new Map<Node,readonly(readonly number[])[]>();
  const read=(node:Node)=>{
   this.checkTime();if(node.state.actor>=0){const ps=f.ranges[node.state.actor].map(h=>{
    const p=[...policy(node.state,h,Object.freeze([...node.actions]))];
    if(p.length!==node.actions.length||p.some(v=>!Number.isFinite(v)||v<0||v>1)||Math.abs(p.reduce((s,v)=>s+v,0)-1)>1e-12)throw Error('Invalid finite policy row');return Object.freeze(p);
   });rows.set(node,ps);node.children.forEach(read);}
  };read(this.#tree);
  const mass=Float64Array.from(this.#worlds,w=>w.mass);
  const run=(target:number,respond:boolean,table:Map<string,ResponseRow>)=>{
   const walk=(node:Node,reach:Float64Array):Float64Array=>{
    this.checkTime();if(node.state.actor<0)return Float64Array.from(node.terminal,u=>u[target]);
    const actor=node.state.actor,isResponse=respond&&actor===target,ps=rows.get(node)!;
    const branches=node.children.map((c,a)=>walk(c,Float64Array.from(reach,(v,w)=>{const p=isResponse?1:ps[this.#worlds[w].indices[actor]][a],product=v*p;if(v>0&&p>0&&product===0)throw new PopulationLimit('Finite counterfactual-reach underflow');return product;})));
    const result=new Float64Array(W);
    if(isResponse){
     f.ranges[target].forEach((h,hi)=>{
      let best=-Infinity,chosen=0;
      for(let a=0;a<node.actions.length;a++){let value=0;for(let w=0;w<W;w++)if(this.#worlds[w].indices[target]===hi)value+=reach[w]*branches[a][w];if(!Number.isFinite(value))throw new PopulationLimit('Finite response value overflow');if(value>best){best=value;chosen=a;}}
      table.set(responseKey(node.state.history,h.cards),freezeDeep({history:[...node.state.history],own:[...h.cards],actions:[...node.actions],frequencies:node.actions.map((_,a)=>Number(a===chosen))}));
      for(let w=0;w<W;w++)if(this.#worlds[w].indices[target]===hi)result[w]=branches[chosen][w];
     });
    }else for(let w=0;w<W;w++)for(let a=0;a<node.actions.length;a++)result[w]+=ps[this.#worlds[w].indices[actor]][a]*branches[a][w];
    if(!result.every(Number.isFinite))throw new PopulationLimit('Finite continuation value overflow');return result;
   };
   const result=walk(this.#tree,mass),value=result.reduce((sum,v,w)=>sum+v*mass[w],0);if(!Number.isFinite(value))throw new PopulationLimit('Finite expected value overflow');return value;
  };
  const tables=Array.from({length:n},()=>new Map<string,ResponseRow>()),values=f.stacks.map((_,p)=>run(p,false,new Map())),bestResponse=f.stacks.map((_,p)=>run(p,true,tables[p]));
  const gains=bestResponse.map((v,p)=>{const gain=v-values[p];if(!Number.isFinite(gain)||gain< -1e-9)throw new PopulationLimit('Finite response gain invalid/overflow');return Math.max(0,gain);});
  this.checkTime();
  return {values,bestResponse,gains,responses:tables.map((table,p)=>Object.freeze({player:p,rows:Object.freeze([...table.values()])})),nodes:this.nodes,worlds:W,rootPot:this.rootPot,broadGrade:null,scope:'complete-declared-finite-river-menu' as const};
 }
}

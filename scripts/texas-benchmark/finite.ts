// Independent, bounded heads-up postflop evaluator. No production poker imports.
import { rankSeven } from '../independent-evaluation/river-reference';
export type Hand={cards:string[];weight:number};
export type State={board:string[];actor:number;paid:number[];round:number[];pending:boolean[];lastRaise:number;history:string[];folded:number|null;terminal:boolean};
export type Game={pot:number;behind:number;bigBlind:number;ranges:Hand[][];root:State};
export type Policy=(state:State,hand:Hand,actions:string[])=>number[];
export const deck=[...'23456789TJQKA'].flatMap(r=>[...'cdhs'].map(s=>r+s));
export const combo=(cards:readonly string[])=>[...cards].sort().join('');
export function actions(g:Game,s:State):string[]{
 if(s.terminal)return[];
 const p=s.actor,o=1-p,call=s.round[o]-s.round[p],left=g.behind-s.paid[p],maximum=s.round[p]+left;
 const result=call>0?['fold','call']:['check'];
 if(left>call&&g.behind-s.paid[o]>0){
  const current=Math.max(...s.round),pot=g.pot+s.paid[0]+s.paid[1];
  const sizes=[Math.min(maximum,Math.max(g.bigBlind,current+s.lastRaise)),maximum,...[.5,1].map(f=>Math.min(maximum,Math.max(g.bigBlind,current+s.lastRaise,current+Math.round((pot+call)*f))))];
  result.push(...[...new Set(sizes)].sort((a,b)=>a-b).filter(n=>n>current).map(n=>'r:'+n));
 }
 return result;
}
export function child(g:Game,s:State,a:string):State{
 if(!actions(g,s).includes(a))throw Error('Independent illegal action '+a);
 const n:State=structuredClone(s),p=s.actor,o=1-p;n.history.push(p+':'+a);n.pending[p]=false;
 if(a==='fold'){n.folded=p;n.terminal=true;return n;}
 if(a==='call'){const pay=Math.min(g.behind-s.paid[p],s.round[o]-s.round[p]);n.paid[p]+=pay;n.round[p]+=pay;}
 if(a.startsWith('r:')){const target=Number(a.slice(2)),raise=target-Math.max(...s.round);n.paid[p]+=target-s.round[p];n.round[p]=target;n.lastRaise=raise>=s.lastRaise?raise:s.lastRaise;n.pending[o]=g.behind-n.paid[o]>0;}
 if(n.paid.some(v=>v===g.behind)&&n.round[0]===n.round[1]){n.terminal=true;return n;}
 if(!n.pending.some(Boolean)){
  if(s.board.length===5){n.terminal=true;return n;}
  n.actor=1;n.round=[0,0];n.pending=[true,true];n.lastRaise=g.bigBlind;n.history.push('/');
 }else n.actor=o;
 return n;
}
export function nativeAction(s:State,a:string):string{
 if(['CHECK','CALL','FOLD'].includes(a))return a.toLowerCase();
 const match=/^(BET|RAISE) ([0-9.]+)$/.exec(a);if(!match)throw Error('Unknown external action '+a);
 const target=s.round[s.actor]+Number(match[2]);if(!Number.isSafeInteger(target))throw Error('Noninteger external wager');return'r:'+target;
}
export function row(values:unknown,count:number):number[]{
 if(!Array.isArray(values)||values.length!==count||values.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>1+1e-6))throw Error('Invalid policy probabilities');
 const total=values.reduce((a,b)=>a+b,0);if(Math.abs(total-1)>1e-5)throw Error('Policy does not normalize');return values.map(v=>v/total);
}
export function observation(s:State){return JSON.stringify([s.board,s.history]);}
export type NativeNode={node_type:string;deal_number?:number;player?:number;actions?:string[];strategy?:{actions:string[];strategy:Record<string,number[]>};childrens?:Record<string,NativeNode>;dealcards?:Record<string,NativeNode>};
export function importNative(g:Game,tree:NativeNode){
 const nodes=new Map<string,{node:NativeNode;state:State;nativeActions:string[];actions:string[]}>();
 let actionNodes=0,chanceNodes=0,rows=0;const incompatible:string[]=[];
 const visit=(s:State,node:NativeNode|undefined)=>{
  if(s.terminal){
   // Native all-in runouts retain chance scaffolding: flop exports one full
   // card layer followed by empty chance placeholders; turn exports an empty
   // placeholder. There must be no additional player decisions anywhere.
   const terminalScaffold=(n:NativeNode|undefined,remaining:number):void=>{
    if(!n)return;
    if(remaining<=0||n.node_type!=='chance_node'||n.actions||n.strategy||n.childrens)throw Error('Unexpected nonterminal reference child');
    if(n.deal_number===0&&!n.dealcards)return;
    if(n.deal_number!==52||!n.dealcards||Object.keys(n.dealcards).length!==52||deck.some(c=>!n.dealcards![c]))throw Error('Invalid terminal chance scaffold');
    for(const child of Object.values(n.dealcards))terminalScaffold(child,remaining-1);
   };
   if(node&&s.folded!==null)throw Error('Unexpected reference continuation after fold');
   terminalScaffold(node,5-s.board.length);return;
  }
  if(!node)throw Error('Missing nonterminal export subtree');
  if(node.node_type==='chance_node'){
   chanceNodes++;if(!node.dealcards)throw Error('Missing reference chance cards');
   const expected=deck.filter(c=>!s.board.includes(c));
   for(const c of expected){const next=node.dealcards[c];if(!next)throw Error('Truncated or isomorphic chance export: '+c);visit({...s,board:[...s.board,c]},next);}
   // v0.2.0 exports all 52 card slots, including already exposed cards.
   // Those impossible slots never enter the finite game's chance measure.
   if(Object.keys(node.dealcards).some(c=>!deck.includes(c)))throw Error('Invalid extra chance card');return;
  }
  if(node.node_type!=='action_node'||node.player!==s.actor||!node.actions||!node.strategy)throw Error('Invalid reference decision schema/actor');
  const supplied=node.actions.map(a=>nativeAction(s,a)),legal=actions(g,s);
  if(new Set(supplied).size!==legal.length||legal.some(a=>!supplied.includes(a))){incompatible.push(JSON.stringify({board:s.board,history:s.history,expected:legal,actual:supplied}));return;}
  if(JSON.stringify(node.actions)!==JSON.stringify(node.strategy.actions))throw Error('Inconsistent reference action row order');
  const normalized:Record<string,number[]>={};
  for(const[h,v]of Object.entries(node.strategy.strategy)){const cs=h.match(/../g);if(!cs||cs.length!==2||cs.some(c=>!deck.includes(c))||new Set(cs).size!==2)throw Error('Invalid reference combo');const key=combo(cs);if(normalized[key])throw Error('Duplicate reference combo');normalized[key]=row(v,supplied.length);rows++;}
  const clone={...node,strategy:{...node.strategy,strategy:normalized}};nodes.set(observation(s),{node:clone,state:s,nativeActions:node.actions,actions:supplied});actionNodes++;
  for(let i=0;i<supplied.length;i++){
   const next=child(g,s,supplied[i]),sub=node.childrens?.[node.actions[i]];
   if(!next.terminal&&next.history.at(-1)==='/'){
    if(!sub)throw Error('Missing exported future street');visit(next,sub);
   }else visit(next,sub);
  }
 };
 visit(g.root,tree);
 const policy:Policy=(s,h,legal)=>{const entry=nodes.get(observation(s));if(!entry)throw Error('Reference observation unavailable');const p=entry.node.strategy!.strategy[combo(h.cards)];if(!p)throw Error('Reference combo unavailable '+combo(h.cards));return legal.map(a=>p[entry.actions.indexOf(a)]);};
 return{policy,nodes,actionNodes,chanceNodes,rows,incompatible};
}
/** Exact information-respecting best response for this finite game.
 * Values are matrices over private deals. At a responding information set an
 * action is selected only AFTER summing over hidden opponent hands. Chance is
 * fully enumerated; no sampled adversary or candidate poker code is used.
 */
export function evaluate(g:Game,policy:Policy,{maxWorlds=2_000_000}={}){
 const [a,b]=g.ranges,n=a.length,m=b.length,size=n*m;
 const remaining=52-4-g.root.board.length,runouts=g.root.board.length===3?remaining*(remaining-1):g.root.board.length===4?remaining:1;
 if(size*runouts>maxWorlds)throw Error('REFERENCE_RESOURCE: private-deal/runout work exceeds '+maxWorlds);
 const rootMass=new Float64Array(size);let total=0;
 for(let i=0;i<n;i++)for(let j=0;j<m;j++)if(new Set([...a[i].cards,...b[j].cards,...g.root.board]).size===4+g.root.board.length){const w=a[i].weight*b[j].weight;rootMass[i*m+j]=w;total+=w;}
 if(!(total>0))throw Error('No compatible joint range');rootMass.forEach((v,k)=>rootMass[k]=v/total);
 const masks=new Map<string,Uint8Array>(),ranks=new Map<string,number[]>();let visits=0;
 const mask=(board:string[])=>{const key=board.join('');let result=masks.get(key);if(!result){result=new Uint8Array(size);for(let i=0;i<n;i++)for(let j=0;j<m;j++)result[i*m+j]=Number(rootMass[i*m+j]>0&&!board.some(c=>a[i].cards.includes(c)||b[j].cards.includes(c)));masks.set(key,result);}return result;};
 const showdown=(s:State):Float64Array=>{
  if(s.board.length<5){const result=new Float64Array(size),denominator=52-s.board.length-4;for(const c of deck)if(!s.board.includes(c)){const value=showdown({...s,board:[...s.board,c]});value.forEach((v,k)=>result[k]+=v/denominator);}return result;}
  const key=s.board.join('');let strength=ranks.get(key);if(!strength){strength=[...a,...b].map(h=>s.board.some(c=>h.cards.includes(c))?0:rankSeven([...h.cards,...s.board]));ranks.set(key,strength);}
  const result=new Float64Array(size),valid=mask(s.board);
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=i*m+j;if(valid[k])result[k]=strength[i]>strength[n+j]?g.pot/2+s.paid[1]:strength[i]<strength[n+j]?-g.pot/2-s.paid[0]:(s.paid[1]-s.paid[0])/2;}
  return result;
 };
 const walk=(s:State,reach:Float64Array,responder:number):Float64Array=>{
  visits++;if(visits>2_000_000)throw Error('REFERENCE_RESOURCE: public traversal limit');
  if(s.terminal){if(s.folded===null)return showdown(s);const valid=mask(s.board);return Float64Array.from(valid,v=>v*(s.folded===0?-g.pot/2-s.paid[0]:g.pot/2+s.paid[1]));}
  const legal=actions(g,s),actor=s.actor,hands=g.ranges[actor],valid=mask(s.board);
  const policies=actor===responder?[]:hands.map(h=>s.board.some(c=>h.cards.includes(c))?legal.map(()=>0):row(policy(s,h,legal),legal.length));
  const branches=legal.map((action,index)=>{
   const next=child(g,s,action),r=Float64Array.from(reach,(v,k)=>v*valid[k]*(actor===responder?1:policies[actor===0?Math.floor(k/m):k%m][index]));
   if(!next.terminal&&next.history.at(-1)==='/'){
    const value=new Float64Array(size),denominator=52-s.board.length-4;
    for(const c of deck)if(!s.board.includes(c)){const leaf=walk({...next,board:[...s.board,c]},r,responder);leaf.forEach((v,k)=>value[k]+=v/denominator);}return value;
   }return walk(next,r,responder);
  });
  const result=new Float64Array(size);
  if(actor===responder){
   for(let h=0;h<hands.length;h++){let selected=0,best=-Infinity;for(let index=0;index<legal.length;index++){let value=0;for(let other=0;other<(actor===0?m:n);other++){const k=actor===0?h*m+other:other*m+h;value+=reach[k]*valid[k]*branches[index][k]*(actor===0?1:-1);}if(value>best){best=value;selected=index;}}
    for(let other=0;other<(actor===0?m:n);other++){const k=actor===0?h*m+other:other*m+h;result[k]=branches[selected][k];}}
  }else for(let k=0;k<size;k++)if(valid[k])for(let index=0;index<legal.length;index++)result[k]+=policies[actor===0?Math.floor(k/m):k%m][index]*branches[index][k];
  return result;
 };
 const average=(values:Float64Array)=>values.reduce((sum,v,k)=>sum+v*rootMass[k],0);
 const ev=average(walk(g.root,rootMass,-1)),br0=average(walk(g.root,rootMass,0)),br1=-average(walk(g.root,rootMass,1));
 const gains=[br0-ev,br1+ev];if(gains.some(v=>!Number.isFinite(v)||v< -1e-8))throw Error('Invalid best-response improvement');
 return{value:[ev,-ev],bestResponse:[br0,br1],gains,normalizedGains:gains.map(v=>v/g.pot),exploitability:(gains[0]+gains[1])/2,exploitabilityPercentPot:50*(gains[0]+gains[1])/g.pot,worldWork:size*runouts,publicVisits:visits,rankBoards:ranks.size};
}

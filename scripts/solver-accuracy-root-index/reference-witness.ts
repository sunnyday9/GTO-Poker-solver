// Independent finite RIVER evaluator with eligibility-grouped integer pots. No production poker imports. Historical per-tier evaluator is preserved separately.
import {rankSeven} from '../independent-evaluation/river-reference';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
export type Hand={cards:string[];weight:number};
export type Fixture={id:string;stacks:number[];button:number;smallBlind:number;bigBlind:number;ante:number;board:string[];prefix:string[];ranges:Hand[][];objective:'chip-ev'|'icm';payouts:number[];bettingRules?:'permissive-increment-v1'|'contestable-increment-v2'};
export type State={street:number;actor:number;left:number[];paid:number[];bets:number[];folded:boolean[];pending:boolean[];acted:(number|null)[];current:number;raise:number;history:string[]};
const rankCaches=new WeakMap<Fixture,Map<string,number>>();
export function initial(f:Fixture):State{
 const n=f.stacks.length,s:State={street:0,actor:-1,left:[...f.stacks],paid:Array(n).fill(0),bets:Array(n).fill(0),folded:Array(n).fill(false),pending:Array(n).fill(true),acted:Array(n).fill(null),current:f.bigBlind,raise:f.bigBlind,history:[]};
 const post=(p:number,amount:number,live:boolean)=>{const v=Math.min(s.left[p],amount);s.left[p]-=v;s.paid[p]+=v;if(live)s.bets[p]+=v;};
 f.stacks.forEach((_,p)=>post(p,f.ante,false));const sb=n===2?f.button:(f.button+1)%n,bb=(sb+1)%n;post(sb,f.smallBlind,true);post(bb,f.bigBlind,true);return advance(f,s,bb);
}
function advance(f:Fixture,s:State,after:number):State{
 const alive=s.left.flatMap((_,p)=>s.folded[p]?[]:[p]),active=alive.filter(p=>s.left[p]>0);s.actor=-1;
 if(alive.length<=1||!active.length)return s;
 s.pending=s.pending.map((v,p)=>v&&!s.folded[p]&&s.left[p]>0);
 if(active.length===1){const p=active[0];s.current=Math.max(...alive.filter(q=>q!==p).map(q=>s.bets[q]));s.pending[p]=s.bets[p]<s.current;if(!s.pending[p])return s;}
 if(!s.pending.some(Boolean)){if(s.street===3)return s;s.street++;s.bets.fill(0);s.pending=s.left.map((v,p)=>v>0&&!s.folded[p]);s.acted.fill(null);s.current=0;s.raise=f.bigBlind;s.history.push('/');return advance(f,s,f.button);}
 for(let k=1;k<=s.left.length;k++){const p=(after+k)%s.left.length;if(s.pending[p]){s.actor=p;return s;}}throw Error('Reference no actor');
}
export function legal(f:Fixture,s:State):string[]{
 if(s.actor<0)return[];const p=s.actor,call=Math.min(s.left[p],Math.max(0,s.current-s.bets[p])),actions=call?['fold','call']:['check'];
 if(s.left.filter((v,q)=>v>0&&!s.folded[q]).length<2||!(s.acted[p]===null||s.current-s.acted[p]!>=s.raise)||s.left[p]+s.bets[p]<=s.current)return actions;
 if(f.bettingRules==='contestable-increment-v2'&&!s.left.some((left,q)=>q!==p&&!s.folded[q]&&left+s.bets[q]>s.current))return actions;
 const cap=s.left[p]+s.bets[p],minimum=Math.max(f.bigBlind,s.current+s.raise),pot=s.paid.reduce((a,b)=>a+b,0),sizes=[Math.min(cap,minimum),cap,...[.5,1].map(frac=>Math.min(cap,Math.max(minimum,s.current+Math.round((pot+call)*frac))))];
 return [...actions,...[...new Set(sizes)].sort((a,b)=>a-b).filter(v=>v>s.current).map(v=>'r:'+v)];
}
export function child(f:Fixture,s:State,a:string,offMenu=false):State{
 const p=s.actor;if(p<0)throw Error('Reference terminal action');
 if(!legal(f,s).includes(a)&&!offMenu)throw Error('Reference illegal action '+a);
 const t=structuredClone(s);t.history.push(p+':'+a);t.pending[p]=false;let paid=0;
 if(a==='fold')t.folded[p]=true;
 else if(a==='call')paid=Math.min(s.left[p],s.current-s.bets[p]);
 else if(a.startsWith('r:')){const to=Number(a.slice(2)),increment=to-s.current;if(f.bettingRules==='contestable-increment-v2'&&!legal(f,s).some(x=>x.startsWith('r:')))throw Error('Reference raise has no contestable/reopened increment');if(to<=s.current||to>s.left[p]+s.bets[p]||(to<Math.max(f.bigBlind,s.current+s.raise)&&to!==s.left[p]+s.bets[p]))throw Error('Invalid reference off-menu wager');paid=to-s.bets[p];t.current=to;if(increment>=s.raise)t.raise=increment;t.pending=t.left.map((v,q)=>q!==p&&v>0&&!t.folded[q]);}
 else if(a!=='check')throw Error('Bad reference action');
 t.left[p]-=paid;t.paid[p]+=paid;t.bets[p]+=paid;t.acted[p]=t.current;return advance(f,t,p);
}
export function root(f:Fixture):State{let s=initial(f);for(const a of f.prefix)s=child(f,s,a,true);while(s.actor>=0&&s.street<3)s=child(f,s,s.current>s.bets[s.actor]?'call':'check');if(s.street!==3||s.actor<0)throw Error('No river decision');return s;}
function icm(stacks:number[],starting:number[],payouts:number[]):number[]{
 // Reuse the existing independent subset-DP reference: O(n*2^n) instead
 // of enumerating n! finishing orders separately at every terminal.
 return subsetPrizeEquity(stacks,payouts,starting);
}
export function settlement(f:Fixture,s:State,holes:string[][]):number[]{
 let cache=rankCaches.get(f);if(!cache){cache=new Map();rankCaches.set(f,cache);}
 const awards=s.left.map(()=>0),alive=s.folded.flatMap((v,p)=>v?[]:[p]),strength=holes.map(h=>{const key=[...h].sort().join('');let rank=cache!.get(key);if(rank===undefined){rank=rankSeven([...h,...f.board]);cache!.set(key,rank);}return rank;});
 const give=(amount:number,eligible:number[])=>{const high=Math.max(...eligible.map(p=>strength[p])),winners=eligible.filter(p=>strength[p]===high).sort((a,b)=>(a-f.button-1+f.stacks.length)%f.stacks.length-(b-f.button-1+f.stacks.length)%f.stacks.length);winners.forEach((p,k)=>awards[p]+=Math.floor(amount/winners.length)+Number(k<amount%winners.length));};
 if(alive.length===1)awards[alive[0]]=s.paid.reduce((a,b)=>a+b,0);
 else{
  // Independent grouping by the complete eligible-set key, before awards.
  // This does not share the production adjacent-run implementation.
  const bags=new Map<string,{amount:number;eligible:number[]}>();let lower=0;
  for(const upper of [...new Set(s.paid)].filter(v=>v>0).sort((a,b)=>a-b)){
   const contributors=s.paid.flatMap((paid,p)=>paid>=upper?[p]:[]),amount=(upper-lower)*contributors.length;lower=upper;
   if(contributors.length===1){awards[contributors[0]]+=amount;continue;}
   const eligible=contributors.filter(p=>!s.folded[p]);if(!eligible.length)throw Error('Reference pot has no eligible player');
   const key=eligible.join(','),bag=bags.get(key);if(bag)bag.amount+=amount;else bags.set(key,{amount,eligible});
  }
  for(const bag of bags.values())give(bag.amount,bag.eligible);
 }
 const final=s.left.map((v,p)=>v+awards[p]);if(final.reduce((a,b)=>a+b,0)!==f.stacks.reduce((a,b)=>a+b,0))throw Error('Reference conservation');return final;
}
export function evaluateRiver(f:Fixture,policy:(s:State,h:Hand,actions:string[])=>number[],maxNodes=200000){
 const s=root(f),worlds:{indices:number[];holes:string[][];weight:number}[]=[];
 const deals=(indices:number[],holes:string[][],weight:number)=>{const p=indices.length;if(p===f.ranges.length){worlds.push({indices,holes,weight});return;}for(let i=0;i<f.ranges[p].length;i++){const h=f.ranges[p][i],used=new Set([...f.board,...holes.flat(),...h.cards]);if(used.size!==f.board.length+holes.length*2+2)continue;deals([...indices,i],[...holes,h.cards],weight*h.weight);}};deals([],[],1);
 if(!worlds.length||worlds.length>4096)throw Error('Reference joint world limit');const total=worlds.reduce((v,w)=>v+w.weight,0),mass=Float64Array.from(worlds,w=>w.weight/total),base=f.objective==='icm'?icm(f.stacks,f.stacks,f.payouts):f.stacks.map(()=>0);let nodes=0;
 type Node={state:State;actions:string[];policies:number[][];children:Node[];values:number[][]};
 const build=(state:State):Node=>{if(++nodes>maxNodes)throw Error('Reference public node limit');const actions=legal(f,state),n:Node={state,actions,policies:[],children:[],values:[]};if(state.actor<0){n.values=worlds.map(w=>{const final=settlement(f,state,w.holes);return f.objective==='chip-ev'?final.map((v,p)=>v-f.stacks[p]):icm(final,f.stacks,f.payouts).map((v,p)=>v-base[p]);});}else{n.policies=f.ranges[state.actor].map(h=>{const r=policy(state,h,actions);if(r.length!==actions.length||r.some(v=>!Number.isFinite(v)||v<0)||Math.abs(r.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Reference policy normalization');return r;});n.children=actions.map(a=>build(child(f,state,a)));}return n;};
 const tree=build(s),chosenByTarget=new Map<number,Map<Node,number[]>>();
 const walk=(n:Node,target:number,responder:boolean,reach:Float64Array):Float64Array=>{if(n.state.actor<0)return Float64Array.from(n.values,v=>v[target]);const actor=n.state.actor,responding=responder&&actor===target,branches=n.children.map((c,a)=>walk(c,target,responder,Float64Array.from(reach,(v,k)=>v*(responding?1:n.policies[worlds[k].indices[actor]][a])))),out=new Float64Array(worlds.length);
  if(responding){const choices:number[]=[];for(let h=0;h<f.ranges[actor].length;h++){let best=-Infinity,chosen=0;for(let a=0;a<n.actions.length;a++){let value=0;for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h)value+=reach[k]*branches[a][k];if(value>best){best=value;chosen=a;}}choices[h]=chosen;for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h)out[k]=branches[chosen][k];}let recorded=chosenByTarget.get(target);if(!recorded){recorded=new Map();chosenByTarget.set(target,recorded);}recorded.set(n,choices);}
  else for(let k=0;k<worlds.length;k++)for(let a=0;a<n.actions.length;a++)out[k]+=n.policies[worlds[k].indices[actor]][a]*branches[a][k];return out;};
 const mean=(v:Float64Array)=>v.reduce((sum,value,k)=>sum+value*mass[k],0),value=f.stacks.map((_,p)=>mean(walk(tree,p,false,mass))),bestResponse=f.stacks.map((_,p)=>mean(walk(tree,p,true,mass))),gains=value.map((v,p)=>bestResponse[p]-v);
 if(gains.some(v=>v< -1e-8||!Number.isFinite(v)))throw Error('Reference negative gain');
 const witnesses=f.stacks.map((_,target)=>{
  const cache=new Map<Node,Float64Array>(),baseline=(n:Node)=>{let v=cache.get(n);if(!v){v=walk(n,target,false,mass);cache.set(n,v);}return v;},rows:{history:string[];state:State;cards:string[];actions:string[];baselinePolicy:number[];chosenAction:string;reachMass:number;contribution:number}[]=[];
  const explain=(n:Node,reach:Float64Array)=>{
   if(n.state.actor<0)return;const actor=n.state.actor,responding=actor===target,choices=responding?chosenByTarget.get(target)!.get(n)!:undefined;
   if(responding){const here=baseline(n);for(let h=0;h<f.ranges[actor].length;h++){const chosen=choices![h],child=baseline(n.children[chosen]);let reachMass=0,contribution=0;for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h){reachMass+=reach[k];contribution+=reach[k]*(child[k]-here[k]);}if(reachMass>0)rows.push({history:[...n.state.history],state:n.state,cards:f.ranges[actor][h].cards,actions:n.actions,baselinePolicy:n.policies[h],chosenAction:n.actions[chosen],reachMass,contribution});}}
   n.children.forEach((child,a)=>explain(child,Float64Array.from(reach,(v,k)=>v*(responding?Number(choices![worlds[k].indices[actor]]===a):n.policies[worlds[k].indices[actor]][a]))));
  };explain(tree,mass);const sum=rows.reduce((v,r)=>v+r.contribution,0);if(Math.abs(sum-gains[target])>1e-8)throw Error('Best-response performance-difference decomposition mismatch');return{target,gain:gains[target],contributionSum:sum,rows};
 });
 return{value,bestResponse,gains,nodes,worlds:worlds.length,unit:f.objective==='chip-ev'?'chips':'prize-units',rootPot:s.paid.reduce((a,b)=>a+b,0),witnesses};
}

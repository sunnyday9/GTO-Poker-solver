import type {GameState} from '../../src/solver/game';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {validateTickets,type TicketRanges} from './weighted-deals';
import type {compileGeneralPosition} from '../../src/solver/general-position';
export const MAX_STEPS=256,MAX_ACTIONS=30;
export interface Moment {n:number;mean:number;m2:number}
export const moment=():Moment=>({n:0,mean:0,m2:0});
export function add(m:Moment,x:number){if(!Number.isFinite(x))throw Error('Invalid MC value');m.n++;const d=x-m.mean;m.mean+=d/m.n;m.m2+=d*(x-m.mean);}
/** Maurer/Pontil2009 Thm4 applied separately to +/-paired gains. Width is
 * the WHOLE range (2R for a difference of payoffs each spanning R).
 * The caller reserves family-wide delta before any outcomes. */
export function confidence(m:Moment,width:number,delta:number){
 if(m.n<2||!(width>0)||!(delta>0&&delta<1))throw Error('Invalid held-out confidence parameters');const variance=Math.max(0,m.m2/(m.n-1)),l=Math.log(2/delta),radius=Math.sqrt(2*variance*l/m.n)+7*width*l/(3*(m.n-1));return{n:m.n,mean:m.mean,sampleVariance:variance,radius,lower:m.mean-radius,upper:m.mean+radius};
}
export function walkGame(root:GameState,policy:(s:GameState)=>readonly number[],uniform:(step:number)=>number,maxSteps=MAX_STEPS):{terminal:GameState;steps:number}{
 let s=root,steps=0;while(s.player>=0){if(steps>=maxSteps)throw Error('Evaluation public-depth resource limit');const actions=s.actions(),p=policy(s),u=uniform(steps++);if(!actions.length||actions.length>MAX_ACTIONS||p.length!==actions.length||p.some(v=>!Number.isFinite(v)||v<0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-8||!Number.isFinite(u)||u<0||u>=1)throw Error('Invalid evaluation policy/uniform');let left=u,selected=p.length-1;for(let a=0;a<p.length;a++){left-=p[a];if(left<0){selected=a;break;}}s=s.child(actions[selected]);}return{terminal:s,steps};
}
export interface PublicObservation {player:number;own:readonly number[];board:readonly number[];history:readonly string[];actions:readonly string[];betting:HoldemState['data']}
export interface PolicyReader {policyAtPublic?:(observation:PublicObservation)=>{frequencies:number[];covered:boolean;source?:string;abstractCovered?:boolean};policyAt(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[]):{frequencies:number[];covered:boolean;source?:string;abstractCovered?:boolean}}
export const DEVIATIONS=['fold','passive','min-raise','max-raise'] as const;
export function deviationAction(actions:readonly string[],mode:typeof DEVIATIONS[number]):string{
 const passive=actions.includes('check')?'check':'call';
 if(mode==='fold')return actions.includes('fold')?'fold':passive;
 if(mode==='passive')return passive;
 const raises=actions.filter(a=>a.startsWith('r:')).sort((a,b)=>Number(a.slice(2))-Number(b.slice(2)));
 return raises.length?(mode==='min-raise'?raises[0]:raises[raises.length-1]):passive;
}
export function observation(s:HoldemState){return{player:s.player,own:s.deal.holes[s.player],board:s.deal.visibleBoard(s.data.street),history:s.data.history,actions:s.actions()};}
export function evaluate(compiled:ReturnType<typeof compileGeneralPosition>,profile:PolicyReader,cards:Buffer,tapes:Buffer,n:number,tickets?:TicketRanges){
 const players=compiled.priors.length,known=compiled.model.board.map(card),stride=2*players+5-known.length,allKnown=new Set(known),full=(52-known.length)*(51-known.length)/2;
 if(tickets){validateTickets(tickets,known);if(tickets.length!==players)throw Error('Weighted range dimensions');for(let p=0;p<players;p++){const range=compiled.priors[p],declared=new Map(tickets[p].map(h=>[[...h.cards].sort((a,b)=>a-b).join(','),h.tickets])),total=range.reduce((s,h)=>s+h.weight,0),weight=tickets[p].reduce((s,h)=>s+h.tickets,0);if(range.length!==declared.size||range.some(h=>{const w=declared.get([...h.cards].sort((a,b)=>a-b).join(','));return w===undefined||Math.abs(h.weight/total-w/weight)>1e-12;}))throw Error('Weighted evaluation law differs from compiled priors');}}
 else for(const range of compiled.priors){const total=range.reduce((s,h)=>s+h.weight,0);if(range.length!==full||range.some(h=>h.cards.some(c=>allKnown.has(c))||Math.abs(h.weight/total-1/full)>1e-12))throw Error('Exact uniform-deck evaluator currently requires ALL uniform board-compatible ranges.');}
 if(cards.length!==n*stride||tapes.length!==n*MAX_STEPS*8)throw Error('Wrong held-out tape dimensions');
 const weightedKeys=tickets?.map(r=>new Set(r.map(h=>[...h.cards].sort((a,b)=>a-b).join(','))));
 const deviations=DEVIATIONS,gains=Array.from({length:players},()=>deviations.map(()=>moment())),values=Array.from({length:players},moment),coverage:Record<string,{visits:number;exact:number;abstract:number;untrained:number}>={},continuationCoverage={visits:0,exact:0,abstract:0,untrained:0},valueMemo=new Map<string,readonly number[]>(),raw=Buffer.alloc(n*players*(1+deviations.length)*8);let memoHits=0,maxDepth=0;
 const value=(s:HoldemState):readonly number[]=>{if(!compiled.valuation)return s.returns();const key=s.settle().stacks.join(',');let u=valueMemo.get(key);if(u){memoHits++;return u;}u=compiled.valuation.returns(s);if(valueMemo.size<50000)valueMemo.set(key,u);return u;};
 for(let i=0;i<n;i++){
  const deck=[...cards.subarray(i*stride,(i+1)*stride)],deal=new Deal(Array.from({length:players},(_,p)=>deck.slice(2*p,2*p+2)),[...known,...deck.slice(2*players)],false),root=new HoldemState(compiled.model.config,deal,compiled.model.data),uniform=(step:number)=>tapes.readDoubleLE((i*MAX_STEPS+step)*8);
  if(weightedKeys)for(let p=0;p<players;p++)if(!weightedKeys[p].has([...deal.holes[p]].sort((a,b)=>a-b).join(',')))throw Error('Held-out hand outside weighted range');
  const read=(s:HoldemState,record=false)=>{const o=observation(s),row=profile.policyAtPublic?profile.policyAtPublic({...o,betting:s.data}):profile.policyAt(o.player,o.own,o.board,o.history,o.actions);if(record){const k=String(o.board.length),c=coverage[k]??{visits:0,exact:0,abstract:0,untrained:0},counts=[c];if(o.history.length>compiled.model.data.history.length)counts.push(continuationCoverage);for(const v of counts){v.visits++;if(row.covered)v.exact++;else if(row.abstractCovered)v.abstract++;else v.untrained++;}coverage[k]=c;}return row.frequencies;};
  const baseline=walkGame(root,s=>read(s as HoldemState,true),uniform),u=value(baseline.terminal as HoldemState);maxDepth=Math.max(maxDepth,baseline.steps);for(let p=0;p<players;p++){add(values[p],u[p]);raw.writeDoubleLE(u[p],(i*players*(1+deviations.length)+p*(1+deviations.length))*8);}
  for(let target=0;target<players;target++)for(let d=0;d<deviations.length;d++){
   const trial=walkGame(root,s=>{if(s.player!==target)return read(s as HoldemState);const a=s.actions(),desired=deviationAction(a,deviations[d]),at=a.indexOf(desired);if(at<0)throw Error('Unavailable declared deviation');return a.map((_,i)=>Number(i===at));},uniform),v=value(trial.terminal as HoldemState)[target];maxDepth=Math.max(maxDepth,trial.steps);add(gains[target][d],v-u[target]);raw.writeDoubleLE(v,(i*players*(1+deviations.length)+target*(1+deviations.length)+d+1)*8);
  }
 }
 // Confidence scaling uses initial chip total or top ICM payout from the
 // separately frozen public request, never observed payoff extrema.
 return{values,gains,coverage,continuationCoverage,maxDepth,raw,valueMemo:{entries:valueMemo.size,hits:memoHits},deviations};
}

import type {HoldemState,Settlement,SettledPot} from '../solver/holdem';

/** Reproduce completed historical practice hands only. Never use for new EVs. */
export function legacyPracticeSettlement(state:HoldemState):Settlement{
 if(state.player>=0||state.initialPot!==0)throw Error('Legacy practice settlement requires a completed practice hand.');
 const d=state.data,n=state.config.stacks.length,alive=d.folded.flatMap((folded,p)=>folded?[]:[p]),awards=Array(n).fill(0),pots:SettledPot[]=[];
 const award=(amount:number,contributors:number[],eligible:number[],refund=false)=>{
  if(!amount)return;if(!eligible.length)throw Error('Legacy pot has no eligible player.');
  const best=eligible.length>1?Math.max(...eligible.map(p=>state.deal.rank(p))):0,winners=eligible.filter(p=>eligible.length===1||state.deal.rank(p)===best).sort((a,b)=>(a-state.config.button-1+n)%n-(b-state.config.button-1+n)%n);
  winners.forEach((p,i)=>awards[p]+=Math.floor(amount/winners.length)+Number(i<amount%winners.length));pots.push({amount,contributors,eligible,winners,refund});
 };
 if(alive.length===1){const winner=alive[0],refund=Math.max(0,d.committed[winner]-Math.max(0,...d.committed.filter((_,p)=>p!==winner)));award(state.pot-refund,d.committed.flatMap((v,p)=>v?[p]:[]),alive);award(refund,[winner],[winner],true);}
 else{let lower=0;for(const upper of [...new Set(d.committed.filter(v=>v>0))].sort((a,b)=>a-b)){const contributors=d.committed.flatMap((v,p)=>v>=upper?[p]:[]),amount=(upper-lower)*contributors.length;award(amount,contributors,contributors.length===1?contributors:contributors.filter(p=>!d.folded[p]),contributors.length===1);lower=upper;}}
 const stacks=d.remaining.map((v,p)=>v+awards[p]);if(stacks.reduce((a,b)=>a+b,0)!==state.config.stacks.reduce((a,b)=>a+b,0))throw Error('Legacy settlement failed conservation.');
 const knockouts=stacks.flatMap((stack,victim)=>stack===0?[{victim,winners:pots.filter(p=>!p.refund&&p.eligible.includes(victim)).at(-1)?.winners.filter(p=>p!==victim)??[]}]:[]);
 return{stacks,awards,pots,knockouts};
}

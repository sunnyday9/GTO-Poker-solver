import { validateObjective } from '../analysis/objective';
import type { AnalysisObjective, UtilityDescriptor } from '../analysis/objective';
import type { Hand } from '../domain/types';
import { icmEquities } from './icm';
import type { HoldemState, Settlement } from './holdem';
import { Random } from './game';

/** Field ICM with common exponential ranking draws. Exact and sampled adapters share one interface. */
export class FieldEquity {
  private shocks:number[][]=[];
  private fixedOrder:{i:number;key:number}[][]|undefined;
  private fixedStacks:number[]|undefined;
  /** queryPlayers enables exact reuse of unchanged outside-table rankings; unqueried entries are omitted. */
  constructor(readonly payouts:readonly number[],readonly players:number,readonly samples=64,seed=41,readonly queryPlayers?:readonly number[]){
    if(!Number.isInteger(players)||players<1||players>2000||!Number.isInteger(samples)||samples<1||samples>4096)throw new Error('Invalid field-equity dimensions.');
    if(queryPlayers&&(new Set(queryPlayers).size!==queryPlayers.length||queryPlayers.some(i=>!Number.isInteger(i)||i<0||i>=players)))throw new Error('Invalid queried field players.');
    if(players>10){const rng=new Random(seed);this.shocks=Array.from({length:samples},()=>Array.from({length:players},()=>-Math.log(Math.max(Number.MIN_VALUE,rng.next()))));}
  }
  evaluate(stacks:readonly number[]):number[]{
    if(stacks.length!==this.players||stacks.some(s=>!Number.isFinite(s)||s<0)||!stacks.some(s=>s>0))throw new Error('Field equity needs matching nonnegative stacks and a surviving player.');
    const alive=stacks.flatMap((s,i)=>s>0?[i]:[]),result=stacks.map(()=>0);
    if(this.players<=10){const values=icmEquities(alive.map(i=>stacks[i]),this.payouts.slice(0,alive.length));alive.forEach((p,i)=>result[p]=values[i]);return result;}
    if(this.queryPlayers){
      const query=new Set(this.queryPlayers),outside=stacks.flatMap((_,i)=>query.has(i)?[]:[i]);
      if(this.fixedStacks&&outside.some(i=>stacks[i]!==this.fixedStacks![i]))throw new Error('Outside-table stacks changed within one field-equity snapshot.');
      if(!this.fixedOrder){this.fixedStacks=[...stacks];this.fixedOrder=this.shocks.map(draw=>outside.filter(i=>stacks[i]>0).map(i=>({i,key:draw[i]/stacks[i]})).sort((a,b)=>a.key-b.key||a.i-b.i));}
      this.shocks.forEach((draw,sample)=>{
        const table=this.queryPlayers!.filter(i=>stacks[i]>0).map(i=>({i,key:draw[i]/stacks[i]})).sort((a,b)=>a.key-b.key||a.i-b.i),fixed=this.fixedOrder![sample];
        table.forEach((entry,tableRank)=>{let low=0,high=fixed.length;while(low<high){const mid=(low+high)>>>1;if(fixed[mid].key<entry.key||(fixed[mid].key===entry.key&&fixed[mid].i<entry.i))low=mid+1;else high=mid;}result[entry.i]+=(this.payouts[low+tableRank]??0)/this.samples;});
      });return result;
    }
    const paid=Math.min(alive.length,this.payouts.findLastIndex(p=>p>0)+1);
    for(const shocks of this.shocks){const order=alive.map(i=>({i,key:shocks[i]/stacks[i]})).sort((a,b)=>a.key-b.key);for(let rank=0;rank<paid;rank++)result[order[rank].i]+=(this.payouts[rank]??0)/this.samples;}
    return result;
  }
}

export interface BountySettlement { cash:number[]; balances:number[];excludedFutureValue:boolean }
/** One-hand bounty ledger. Winner ordering comes from the rules module, including side-pot coverage. */
export function settleBounties(balances:readonly number[],settlement:Settlement,rules:Extract<AnalysisObjective,{kind:'icm'}>['bounty'],finalWinner?:number):BountySettlement{
  if(balances.length!==settlement.stacks.length||balances.some(n=>!Number.isSafeInteger(n)||n<0))throw new Error('Invalid bounty balances.');
  const seen=new Set<number>();for(const ko of settlement.knockouts){
    if(!Number.isInteger(ko.victim)||ko.victim<0||ko.victim>=balances.length||seen.has(ko.victim)||settlement.stacks[ko.victim]!==0||!ko.winners.length||new Set(ko.winners).size!==ko.winners.length||ko.winners.some(p=>!Number.isInteger(p)||p<0||p>=balances.length||settlement.stacks[p]<=0))throw new Error('Invalid knockout attribution.');seen.add(ko.victim);
  }
  const cash=balances.map(()=>0),next=[...balances];
  if(rules.kind==='none')return {cash,balances:next,excludedFutureValue:false};
  if(rules.kind==='mystery'){
    if(rules.active){
      if(settlement.knockouts.length>rules.remainingPrizes.length)throw new Error('The remaining mystery pool cannot cover this hand’s eliminations.');
      const mean=rules.remainingPrizes.reduce((s,p)=>s+p,0)/rules.remainingPrizes.length;
      for(const ko of settlement.knockouts){if(!ko.winners.length)throw new Error('Missing bounty-winning pot attribution.');for(const p of ko.winners)cash[p]+=mean/ko.winners.length;}
    }
    return {cash,balances:next,excludedFutureValue:true};
  }
  const split=(amount:number,winners:number[],target:number[])=>winners.forEach((p,i)=>target[p]+=Math.floor(amount/winners.length)+(i<amount%winners.length?1:0));
  for(const ko of settlement.knockouts){
    if(!ko.winners.length||ko.winners.some(p=>settlement.stacks[p]===0))throw new Error('Missing surviving bounty winner.');
    const total=balances[ko.victim],immediate=rules.kind==='ko'?total:Number(BigInt(total)*BigInt(rules.cashBasisPoints)/10000n);
    next[ko.victim]=0;split(immediate,ko.winners,cash);split(total-immediate,ko.winners,next);
  }
  if(finalWinner!==undefined&&rules.winnerCollectsOwn){cash[finalWinner]+=next[finalWinner];next[finalWinner]=0;}
  if(next.reduce((s,n)=>s+n,0)+cash.reduce((s,n)=>s+n,0)!==balances.reduce((s,n)=>s+n,0))throw new Error('Bounty ledger failed conservation.');
  return {cash,balances:next,excludedFutureValue:rules.kind==='pko'};
}

export interface TerminalValuation { descriptor:UtilityDescriptor;checkpointIdentity?:string;returns:(state:HoldemState)=>readonly number[] }
export function tournamentValuation(hand:Hand,requested:AnalysisObjective,seed=41):TerminalValuation{
  const objective=validateObjective(hand,requested);
  if(objective.kind==='chip-ev')return {checkpointIdentity:JSON.stringify(objective),descriptor:{objective:'chip-ev',unit:'chips',method:'chip-ev',bounty:'none',assumptions:[]},returns:state=>state.returns()};
  const field=objective.field,actors=[...hand.players].sort((a,b)=>a.seat-b.seat).map(p=>p.name),indices=actors.map(p=>field.findIndex(f=>f.player===p));
  if(indices.some(i=>i<0))throw new Error('Missing table player in tournament field.');
  const equity=new FieldEquity(objective.payouts,field.length,objective.icmSamples,seed,indices),initial=equity.evaluate(field.map(p=>p.stack)),memo=new Map<string,number[]>();
  const descriptor:UtilityDescriptor={objective:'icm',unit:'minor-currency',currency:objective.currency,method:field.length<=10?'exact-icm':'sampled-icm',icmSamples:field.length<=10?undefined:objective.icmSamples,bounty:objective.bounty.kind,assumptions:['Other-table stacks stay fixed during this hand.','Simultaneous eliminations rank by starting stack; equal stacks split affected payouts.','Future blind increases and table moves are excluded.',...(field.length>10?['ICM ranking-sample uncertainty is not included in action-EV standard errors.']:[]),...(objective.bounty.kind==='none'?[]:['Future bounty opportunities and the future value of carried PKO balances are excluded.'])]};
  return {descriptor,checkpointIdentity:JSON.stringify(objective),returns:state=>{
    const settlement=state.settle(),key=settlement.stacks.join(',')+'|'+settlement.knockouts.map(k=>`${k.victim}:${k.winners.join(',')}`).join(';');
    const cached=memo.get(key);if(cached)return cached;
    const stacks=field.map(p=>p.stack);indices.forEach((index,p)=>stacks[index]=settlement.stacks[p]);
    const values=equity.evaluate(stacks),survivors=stacks.filter(s=>s>0).length;
    const out=indices.filter(i=>stacks[i]===0).sort((a,b)=>field[b].stack-field[a].stack);
    for(let start=0;start<out.length;){let end=start+1;while(end<out.length&&field[out[end]].stack===field[out[start]].stack)end++;
      const prize=out.slice(start,end).reduce((s,_,offset)=>s+(objective.payouts[survivors+start+offset]??0),0)/(end-start);
      for(let i=start;i<end;i++)values[out[i]]=prize;start=end;
    }
    const final=survivors===1?indices.findIndex(i=>stacks[i]>0):undefined;
    const bounty=settleBounties(indices.map(i=>field[i].bounty),settlement,objective.bounty,final===-1?undefined:final);
    const result=indices.map((i,p)=>values[i]-initial[i]+bounty.cash[p]);
    if(memo.size>=10000)memo.clear();memo.set(key,result);return result;
  }};
}

/** Isolated prototype: known immutable public-position valuation only. */
import {GeneralSolver} from '../../src/solver/general-solver';
import type {GeneralBudget} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import type {TerminalValuation} from '../../src/solver/tournament-value';
import {icmEquities} from '../../src/solver/icm';
import {icmValues} from '../../src/solver/final-table-value';

export interface MemoLimits {terminalEntries:number;terminalKeyBytes:number;icmEntries:number;valueCells:number}
export const DEFAULT_MEMO_LIMITS:Readonly<MemoLimits>=Object.freeze({terminalEntries:20000,terminalKeyBytes:16*1024*1024,icmEntries:4096,valueCells:250000});
interface Owner {objective:'chip-ev'|'icm';starting:readonly number[];payouts:readonly number[]}
const owners=new WeakMap<TerminalValuation,Owner>();
function freeze<T>(v:T):T {if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
const stockSettle=HoldemState.prototype.settle,stockReturns=HoldemState.prototype.returns,stockRank=Deal.prototype.rank;
export function memoizeOwnedValuation(input:TerminalValuation|undefined,limits:MemoLimits={...DEFAULT_MEMO_LIMITS}){
 const cap={...limits};
 for(const[k,max]of [['terminalEntries',100000],['terminalKeyBytes',64*1024*1024],['icmEntries',20000],['valueCells',1000000]]as const)if(!Number.isSafeInteger(cap[k])||cap[k]<0||cap[k]>max)throw Error('Invalid memo capacity '+k);
 const stats={owned:!!input&&owners.has(input),calls:0,terminalHits:0,terminalMisses:0,terminalAdmissions:0,terminalCapacityMisses:0,terminalKeyBytes:0,helperKeyBytes:0,publicKeyAdmissions:0,icmHits:0,icmMisses:0,icmAdmissions:0,icmCapacityMisses:0,valueCells:0,passthroughCalls:0};
 if(!input||!owners.has(input))return {valuation:input,statistics:()=>({...stats})};
 const owner=owners.get(input)!,terminal=new Map<string,readonly number[]>(),icm=new Map<string,readonly number[]>(),publicKeys=new WeakMap<object,number>();
 let firstConfig:object|undefined,lastConfig:{config:object;key:string}|undefined,lastWorld:{deal:Deal;holes:Deal['holes'];board:Deal['board'];key:string}|undefined;
 const base=owner.objective==='icm'?icmEquities(owner.starting,owner.payouts):[];
 const immutable=(values:readonly number[])=>{if(values.length!==owner.starting.length||values.some(v=>!Number.isFinite(v)))throw Error('Invalid memo utility');return Object.freeze([...values]);};
 const cells=owner.starting.length;
 const evaluate=(state:HoldemState):readonly number[]=>{
  if(owner.objective!=='icm'||!cap.icmEntries)return input.returns(state);
  const stacks=state.settle().stacks,key=JSON.stringify(stacks),hit=icm.get(key);
  if(hit){stats.icmHits++;return hit;}
  stats.icmMisses++;const result=immutable(icmValues(stacks,owner.starting,owner.payouts).map((v,p)=>v-base[p]));
  if(icm.size<cap.icmEntries&&stats.valueCells+cells<=cap.valueCells){icm.set(key,result);stats.icmAdmissions++;stats.valueCells+=cells;}else stats.icmCapacityMisses++;
  return result;
 };
 const valuation:TerminalValuation={...input,returns:state=>{
  stats.calls++;
  // A foreign/mutable context or instrumented stock method uses the original
  // callback. No arbitrary callback is enrolled by a descriptor/name match.
  const config=state.config,deal=state.deal;
  if(state.player>=0||Object.getPrototypeOf(state)!==HoldemState.prototype||Object.getPrototypeOf(deal)!==Deal.prototype||state.settle!==stockSettle||state.returns!==stockReturns||deal.rank!==stockRank||!Object.isFrozen(config)||!Object.isFrozen(config.stacks)||!Object.isFrozen(config.betSizes)){
   stats.passthroughCalls++;return input.returns(state);
  }
  if(!cap.terminalEntries||!cap.terminalKeyBytes||cap.valueCells<cells)return evaluate(state);
  if(firstConfig===undefined)firstConfig=config;
  if(!lastConfig||lastConfig.config!==config)lastConfig={config,key:config===firstConfig?'i0':'v'+JSON.stringify(config)};
  const configKey=lastConfig.key;let world=lastWorld;
  if(!world||world.deal!==deal||world.holes!==deal.holes||world.board!==deal.board){
   if(!Object.isFrozen(deal.holes)||deal.holes.some(h=>!Object.isFrozen(h))||!Object.isFrozen(deal.board)){stats.passthroughCalls++;return input.returns(state);}
   world={deal,holes:deal.holes,board:deal.board,key:JSON.stringify([deal.holes,deal.board])};lastWorld=world;
  }
  // HoldemState freezes this object and every contained primitive array.
  // Use scoped identities only for that immutable snapshot, under a bounded helper cap.
  const data=state.data;
  if(!Object.isFrozen(data)||[data.remaining,data.committed,data.roundBets,data.folded,data.pending,data.lastActedAt,data.history].some(a=>!Object.isFrozen(a))){stats.passthroughCalls++;return input.returns(state);}
  let identity=publicKeys.get(data),publicKey:string;
  if(identity===undefined&&stats.publicKeyAdmissions<cap.terminalEntries){identity=++stats.publicKeyAdmissions;publicKeys.set(data,identity);}
  // IDs are never reused. Distinct frozen snapshots may miss an equivalent
  // value entry, but cannot collide. Admission overflow retains a full-value
  // encoding with a separate prefix, preserving uncached capacity fallback.
  publicKey=identity===undefined?'v'+JSON.stringify(data):'i'+identity;
  const key=configKey+'|'+world.key+'|'+state.player+'|'+state.initialPot+'|'+publicKey,hit=terminal.get(key);
  if(hit){stats.terminalHits++;return hit;}
  stats.terminalMisses++;const result=immutable(evaluate(state)),bytes=Buffer.byteLength(key);
  if(terminal.size<cap.terminalEntries&&stats.terminalKeyBytes+stats.helperKeyBytes+bytes<=cap.terminalKeyBytes&&stats.valueCells+cells<=cap.valueCells){terminal.set(key,result);stats.terminalAdmissions++;stats.terminalKeyBytes+=bytes;stats.valueCells+=cells;}else stats.terminalCapacityMisses++;
  return result;
 }};
 return {valuation,statistics:()=>({...stats})};
}
export function createMemoPositionSolver(request:GeneralPositionRequest,budget:Partial<GeneralBudget>={},limits:MemoLimits={...DEFAULT_MEMO_LIMITS}){
 const owned=freeze(structuredClone(request)),compiled=compileGeneralPosition(owned);
 // The vector path has separate payoff kernels and remains an actual dispatch
 // control, rather than acquiring this private-deal adapter accidentally.
 if(owned.stacks.length===2)return {solver:new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation),statistics:()=>({vectorPassthrough:true})};
 const original:TerminalValuation=compiled.valuation??{descriptor:{objective:'chip-ev',unit:'chips',method:'chip-ev',bounty:'none',assumptions:[]},returns:state=>state.returns()};
 owners.set(original,{objective:owned.objective,starting:Object.freeze([...owned.stacks]),payouts:Object.freeze([...owned.payouts])});
 const memo=memoizeOwnedValuation(original,limits),solver=new GeneralSolver(compiled.model,compiled.priors,budget,memo.valuation);freeze(solver.model);
 return {solver,statistics:memo.statistics};
}

import type { Hand } from '../domain/types';

export type BountyRules={kind:'none'}|{kind:'ko';winnerCollectsOwn:boolean}|{kind:'pko';cashBasisPoints:number;winnerCollectsOwn:boolean}|{kind:'mystery';active:boolean;remainingPrizes:number[]};
export interface FieldPlayer { player:string; stack:number; bounty:number }
export type AnalysisObjective={kind:'chip-ev'}|{kind:'icm';version:1;currency:string;field:FieldPlayer[];payouts:number[];bounty:BountyRules;icmSamples:number};
export interface UtilityDescriptor { objective:'chip-ev'|'icm';unit:'chips'|'minor-currency';currency?:string;method:'chip-ev'|'exact-icm'|'sampled-icm';icmSamples?:number;bounty:BountyRules['kind'];assumptions:string[] }
export interface StudyConfiguration { handId:string;handIdentity:string;objective:AnalysisObjective;updatedAt:string;settings?:import('./session-settings').SessionSettings;activeJobId?:string }
export const CHIP_EV:AnalysisObjective={kind:'chip-ev'};

/** Canonical immutable request data. Amounts are chips for stacks and minor currency units for prizes. */
export function validateObjective(hand:Hand,input:unknown=CHIP_EV):AnalysisObjective{
  const value=input as AnalysisObjective;
  if(value?.kind==='chip-ev')return {kind:'chip-ev'};
  if(value?.kind!=='icm'||value.version!==1)throw new Error('Choose a supported analysis objective.');
  if(!['USD','EUR','GBP','CNY','CAD','AUD'].includes(value.currency))throw new Error('Supported study currencies: USD, EUR, GBP, CNY, CAD, AUD.');
  if(!Array.isArray(value.field)||value.field.length<hand.players.length||value.field.length>2000)throw new Error('Provide the complete remaining field, up to 2,000 players.');
  const money=(n:number)=>Number.isSafeInteger(n)&&n>=0;
  if(value.field.some(p=>!p||typeof p.player!=='string'||!p.player.trim()||p.player.length>100||!Number.isSafeInteger(p.stack)||p.stack<=0||!money(p.bounty)))throw new Error('Every field player needs a unique name, positive chip stack and nonnegative bounty.');
  if(new Set(value.field.map(p=>p.player)).size!==value.field.length)throw new Error('Field player names must be unique.');
  if(!Number.isSafeInteger(value.field.reduce((s,p)=>s+p.stack,0))||!Number.isSafeInteger(value.field.reduce((s,p)=>s+p.bounty,0)))throw new Error('Field totals exceed supported precision.');
  if(hand.players.some(p=>value.field.find(f=>f.player===p.name)?.stack!==p.startingStack))throw new Error('Table-player stacks must match the beginning of this hand.');
  if(!Array.isArray(value.payouts)||!value.payouts.length||value.payouts.length>value.field.length||value.payouts.some((p,i)=>!money(p)||(i>0&&p>value.payouts[i-1]))||!Number.isSafeInteger(value.payouts.reduce((s,p)=>s+p,0)))throw new Error('Payouts must be nonnegative, descending amounts for the remaining field.');
  if(!Number.isInteger(value.icmSamples)||value.icmSamples<8||value.icmSamples>256)throw new Error('Sampled ICM requires 8–256 ranking samples.');
  let bounty:BountyRules;
  if(value.bounty?.kind==='none')bounty={kind:'none'};
  else if(value.bounty?.kind==='ko'&&typeof value.bounty.winnerCollectsOwn==='boolean')bounty={kind:'ko',winnerCollectsOwn:value.bounty.winnerCollectsOwn};
  else if(value.bounty?.kind==='pko'&&typeof value.bounty.winnerCollectsOwn==='boolean'&&Number.isInteger(value.bounty.cashBasisPoints)&&value.bounty.cashBasisPoints>=0&&value.bounty.cashBasisPoints<=10000)bounty={kind:'pko',cashBasisPoints:value.bounty.cashBasisPoints,winnerCollectsOwn:value.bounty.winnerCollectsOwn};
  else if(value.bounty?.kind==='mystery'&&typeof value.bounty.active==='boolean'&&Array.isArray(value.bounty.remainingPrizes)&&value.bounty.remainingPrizes.length<=10000&&value.bounty.remainingPrizes.every(money)&&(!value.bounty.active||value.bounty.remainingPrizes.length>0)&&Number.isSafeInteger(value.bounty.remainingPrizes.reduce((s,p)=>s+p,0)))bounty={kind:'mystery',active:value.bounty.active,remainingPrizes:[...value.bounty.remainingPrizes]};
  else throw new Error('Provide a supported bounty profile and its required inputs.');
  return {kind:'icm',version:1,currency:value.currency,field:value.field.map(p=>({...p})).sort((a,b)=>a.player.localeCompare(b.player)),payouts:[...value.payouts,...Array(value.field.length-value.payouts.length).fill(0)],bounty,icmSamples:value.icmSamples};
}
